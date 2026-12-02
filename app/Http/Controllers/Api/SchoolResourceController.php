<?php

namespace App\Http\Controllers\Api;

use App\Services\ReferenceNumber;
use App\Services\SchoolRecordHooks;
use App\Support\CurrentBranch;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;

/**
 * One controller for every table of database/schema.sql listed in config/school.php.
 * Rows are limited to the current branch (X-Branch-Id header) by the BelongsToBranch trait,
 * and the database itself enforces the schema rules (checks, composite keys, triggers);
 * their errors are turned into readable 422 messages.
 */
class SchoolResourceController extends BaseController
{
    protected array $resource = [];
    protected string $slug = '';

    /** Store person photos as files; database columns keep a host-independent public path. */
    public function uploadPhoto(Request $request)
    {
        $request->validate(['photo' => ['required', 'image', 'mimes:jpeg,jpg,png,webp', 'max:2048']]);
        $path = $request->file('photo')->store('school/photos', 'public');
        // Never persist APP_URL here. A value such as http://localhost/storage/...
        // breaks as soon as the UI is opened through another host or port.
        return $this->successResponse(['url' => '/storage/' . ltrim($path, '/')], 'Image uploaded');
    }

    protected function boot(Request $request, ?string $slug = null): void
    {
        $this->slug = $slug ?? (string) $request->route('resource');
        $this->resource = config("school.resources.{$this->slug}") ?? abort(404, 'Unknown resource');
        $this->model = $this->resource['model'];
        $this->searchableFields = $this->resource['search'] ?? [];
        $this->relationships = $this->resource['with'] ?? [];
        $table = (new $this->model)->getTable();
        $this->sortableFields = Schema::getColumnListing($table);
        if (in_array('updated_by', $this->sortableFields, true)) {
            $this->relationships[] = 'editor:id,name';   // "Who" column
        }
        $this->defaultSortField = 'id';
    }

    protected function allow(Request $request, string $action): void
    {
        // The Teacher Portal needs these as private lookup data even when their administrative
        // pages are not granted. scopeForTeacher() limits people, classes and teaching records
        // to the signed-in teacher, so this does not expose the full administration modules.
        $teacherLookups = ['staff', 'staff-leaves', 'academic-years', 'terms', 'shifts', 'periods', 'rooms', 'classes', 'subjects', 'students', 'student-enrollments', 'teacher-classes', 'timetable', 'grading-scales', 'exams', 'results'];
        if ($action === 'view' && $request->user()?->can('view teacher portal') && in_array($this->slug, $teacherLookups, true)) {
            return;
        }
        // Every database resource has its own CRUD permissions.
        $resourceName = str_replace('-', ' ', $this->slug);
        $name = "{$action} {$resourceName}";
        abort_unless($request->user()?->can($name), 403, "You need the \"{$name}\" permission.");
        if ($action !== 'view' && app(CurrentBranch::class)->isAll()) {
            abort(422, 'Choose a branch before changing records (you are viewing all branches).');
        }
    }

    /** Fillable fields of one input row; computed columns are ignored. */
    protected function input(array $input, $instance): array
    {
        return collect($input)->only($instance->getFillable())
            ->map(fn ($v) => $v === '' ? null : $v)
            ->all();
    }

    /**
     * Writes one row (new or existing): reference number, user columns, name → id lookups,
     * branch checks, then the related rows (see SchoolRecordHooks). Runs inside the caller's transaction.
     */
    protected function saveRow($row, array $input, Request $request): void
    {
        $creating = ! $row->exists;
        $data = $this->input($input, $row);
        if ($this->slug === 'staff-leaves') {
            $canApprove = $request->user()->can('edit staff leaves');
            if (! $canApprove) {
                $staff = $request->user()->staff;
                abort_unless($staff && $staff->status === 'active', 403, 'This account is not linked to an active teacher or staff record.');
                $data['staff_id'] = $staff->id;
                $data['student_id'] = null;
                $data['status'] = 'pending';
                $data['approved_by'] = null;
                $data['approved_at'] = null;
            } elseif (in_array($data['status'] ?? $row->status ?? 'pending', ['approved', 'rejected'], true)) {
                $data['approved_by'] = $request->user()->id;
                $data['approved_at'] = now();
            } else {
                $data['status'] = 'pending';
                $data['approved_by'] = null;
                $data['approved_at'] = null;
            }
        }
        if ($this->slug === 'staff') {
            $firstName = trim((string) ($data['first_name'] ?? $row->first_name));
            $lastName = trim((string) ($data['last_name'] ?? $row->last_name));
            $phone = trim((string) ($data['phone'] ?? $row->phone));
            $email = trim((string) ($data['email'] ?? $row->email));
            abort_unless($firstName || $lastName, 422, 'Teacher or staff full name is required.');
            abort_unless($phone, 422, 'Teacher or staff phone number is required.');
            abort_unless($email && filter_var($email, FILTER_VALIDATE_EMAIL), 422, 'A valid teacher or staff email address is required.');
        }
        if ($this->slug === 'students') {
            if (! $creating && filter_var($input['status_only'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
                $status = strtolower((string) ($data['status'] ?? $row->status ?? 'active'));
                abort_unless(in_array($status, ['active', 'inactive', 'graduated', 'transferred', 'dropped'], true), 422, 'Invalid student status.');
                $data = [
                    'status' => $status,
                    'status_reason' => $status === 'active' ? null : ($data['status_reason'] ?? null),
                    'status_date' => $data['status_date'] ?? now()->toDateString(),
                ];
            } else {
            $newResponsible = $input['new_responsible'] ?? null;
            if ($newResponsible !== null) {
                abort_unless(is_array($newResponsible), 422, 'New Parent information is invalid.');
                $name = trim((string) ($newResponsible['name'] ?? ''));
                $phone = preg_replace('/^252/', '', preg_replace('/\D+/', '', (string) ($newResponsible['phone1'] ?? '')));
                abort_unless($name !== '' && $phone !== '', 422, 'New Parent name and phone are required.');
                abort_unless(! \App\Models\Responsible::query()->where('phone1', $phone)->exists(), 422, 'This parent phone is already registered. Select Existing Parent instead.');
                $parent = \App\Models\Responsible::create([
                    'name' => $name,
                    'phone1' => $phone,
                    'phone2' => filled($newResponsible['phone2'] ?? null) ? trim((string) $newResponsible['phone2']) : null,
                    'state' => 'active',
                ]);
                app(\App\Services\AutoUserProvisioner::class)->forResponsible($parent);
                $data['responsible_id'] = $parent->id;
            }

            $newAddress = $input['new_address'] ?? null;
            if ($newAddress !== null) {
                abort_unless(is_array($newAddress), 422, 'New Address information is invalid.');
                $district = trim((string) ($newAddress['district'] ?? ''));
                $village = trim((string) ($newAddress['village'] ?? ''));
                $area = trim((string) ($newAddress['area'] ?? ''));
                abort_unless($district !== '' && $village !== '' && $area !== '', 422, 'New Address district, village and area are required.');
                $address = \App\Models\Address::query()
                    ->where(['district' => $district, 'village' => $village, 'area' => $area])
                    ->first()
                    ?? \App\Models\Address::create([
                        'district' => $district,
                        'village' => $village,
                        'area' => $area,
                    ]);
                $data['address_id'] = $address->id;
            }
            abort_unless(! empty($data['responsible_id'] ?? $row->responsible_id), 422, 'Select an Existing Parent or add a New Parent.');
            abort_unless(! empty($data['address_id'] ?? $row->address_id), 422, 'Select an Existing Address or add a New Address.');

            $admissionType = strtolower((string) ($data['admission_type'] ?? $row->admission_type ?? 'new'));
            abort_unless(in_array($admissionType, ['new', 'transfer'], true), 422, 'Admission Type must be New or Transfer.');
            $data['admission_type'] = $admissionType;
            $previousSchool = trim((string) ($data['previous_school'] ?? $row->previous_school ?? ''));
            if ($admissionType === 'transfer') {
                abort_unless($previousSchool !== '', 422, 'Previous School is required for a transfer student.');
                $data['previous_school'] = $previousSchool;
            } else {
                $data['previous_school'] = null;
            }

            $hasDisability = filter_var($data['has_disability'] ?? $row->has_disability ?? false, FILTER_VALIDATE_BOOLEAN);
            $data['has_disability'] = $hasDisability;
            $details = trim((string) ($data['disability_details'] ?? $row->disability_details ?? ''));
            if ($hasDisability) {
                abort_unless($details !== '', 422, 'Disability Type is required when Has Disability is Yes.');
                $data['disability_details'] = $details;
            } else {
                $data['disability_details'] = null;
            }

            $category = strtolower((string) ($data['student_category'] ?? $row->student_category ?? 'regular'));
            abort_unless(in_array($category, ['regular', 'refugee'], true), 422, 'Student Category must be Regular or Refugee.');
            $data['student_category'] = $category;
            }
        }
        // Operational records always belong to the branch's current academic context.
        // Academic setup/planning screens remain free to manage future and historical years.
        $currentContextResources = ['student-enrollments', 'teacher-classes', 'class-form-masters', 'class-leaders', 'exams', 'timetable', 'student-attendance'];
        if (in_array($this->slug, $currentContextResources, true)) {
            if ($creating) {
                $branchId = $data['branch_id'] ?? app(CurrentBranch::class)->id();
                $academicYear = \App\Models\AcademicYear::withoutBranchScope()
                    ->where('branch_id', $branchId)->where('is_current', true)->first();
                abort_unless($academicYear, 422, 'Configure a current academic year in Academics before adding this record.');
                if (in_array('academic_year_id', $row->getFillable(), true)) {
                    $data['academic_year_id'] = $academicYear->id;
                }
                if (in_array('term_id', $row->getFillable(), true)) {
                    $term = \App\Models\Term::withoutBranchScope()
                        ->where('academic_year_id', $academicYear->id)->where('is_current', true)->first();
                    abort_unless($term, 422, 'Configure a current term for the current academic year before adding this record.');
                    $data['term_id'] = $term->id;
                }
            } else {
                // Academic context is immutable after creation; other fields remain editable.
                unset($data['academic_year_id'], $data['term_id']);
            }
        }
        if ($this->slug === 'timetable') {
            $branchId = $data['branch_id'] ?? $row->branch_id ?? app(CurrentBranch::class)->id();
            $period = \App\Models\Period::query()
                ->where('branch_id', $branchId)
                ->where('period_no', $data['period_no'] ?? $row->period_no)
                ->where('status', 'active')
                ->first();
            abort_unless($period, 422, 'Select an active period configured in Academics → Periods.');
            $class = \App\Models\SchoolClass::query()->find($data['class_id'] ?? $row->class_id ?? 0);
            abort_unless($class, 422, 'Select a valid class.');
            abort_unless((int) $period->shift_id === (int) $class->shift_id, 422, 'Select a period belonging to the class shift.');
            $data['start_time'] = $period->start_time;
            $data['end_time'] = $period->end_time;
            $assignment = \App\Models\TeacherClass::query()
                ->where('staff_id', $data['staff_id'] ?? $row->staff_id ?? 0)
                ->where('class_id', $data['class_id'] ?? $row->class_id ?? 0)
                ->where('subject_id', $data['subject_id'] ?? $row->subject_id ?? 0)
                ->where('academic_year_id', $data['academic_year_id'] ?? $row->academic_year_id ?? 0)
                ->where('status', 'active')
                ->first();
            abort_unless($assignment, 422, 'Assign this teacher to the selected class and subject in Teacher Classes first.');

            // teacher_classes.weekly_periods is the allowed weekly allocation for
            // this exact teacher + class + subject. It is not merely descriptive.
            // Increase it on Teacher Classes before adding more timetable slots.
            if (($data['status'] ?? $row->status ?? 'active') === 'active') {
                $usedPeriods = \App\Models\Timetable::query()
                    ->where('staff_id', $assignment->staff_id)
                    ->where('class_id', $assignment->class_id)
                    ->where('subject_id', $assignment->subject_id)
                    ->where('academic_year_id', $assignment->academic_year_id)
                    ->where('term_id', $data['term_id'] ?? $row->term_id ?? 0)
                    ->where('status', 'active')
                    ->when($row->exists, fn ($query) => $query->where('id', '!=', $row->id))
                    ->count();
                abort_if($usedPeriods >= $assignment->weekly_periods, 422,
                    "Weekly allocation reached ({$assignment->weekly_periods} periods). Increase Weekly Periods in Teacher Classes first.");
            }
        }
        if ($this->slug === 'student-attendance' && ! $request->user()->hasRole('admin')) {
            $staff = $request->user()->staff;
            abort_unless($staff && $staff->status === 'active', 403, 'This account is not linked to an active teacher record.');
            $attendanceDate = \Carbon\Carbon::parse($data['attendance_date'] ?? $row->attendance_date ?? now())->toDateString();
            abort_unless($attendanceDate === now()->toDateString(), 403, 'Teachers can record attendance for today only. Ask an administrator to change an earlier date.');
            $assigned = \App\Models\TeacherClass::query()
                ->where('staff_id', $staff->id)
                ->where('class_id', $data['class_id'] ?? 0)
                ->where('academic_year_id', $data['academic_year_id'] ?? $row->academic_year_id ?? 0)
                ->where('status', 'active')
                ->exists();
            abort_unless($assigned, 403, 'You can record attendance only for a class assigned to you in the current academic year.');
            $data['staff_id'] = $staff->id;
            $data['subject_id'] = null;
            $data['period_no'] = 0;
        }
        if ($this->slug === 'class-leaders') {
            $enrolled = \App\Models\StudentEnrollment::query()
                ->where('student_id', $data['student_id'] ?? 0)
                ->where('class_id', $data['class_id'] ?? 0)
                ->where('academic_year_id', $data['academic_year_id'] ?? $row->academic_year_id ?? 0)
                ->where('status', 'active')
                ->exists();
            abort_unless($enrolled, 422, 'The selected student is not actively enrolled in this class and academic year.');
        }
        if ($this->slug === 'results' && $request->user()->can('view teacher portal')) {
            $staff = $request->user()->staff;
            abort_unless($staff && $staff->status === 'active', 403, 'This teacher account is not linked to an active teacher record.');
            $exam = \App\Models\Exam::withoutBranchScope()->find($data['exam_id'] ?? $row->exam_id);
            $assigned = $exam && \App\Models\TeacherClass::query()
                ->where('staff_id', $staff->id)
                ->where('class_id', $data['class_id'] ?? $row->class_id ?? 0)
                ->where('subject_id', $data['subject_id'] ?? $row->subject_id ?? 0)
                ->where('academic_year_id', $exam->academic_year_id)
                ->where('status', 'active')->exists();
            abort_unless($assigned, 403, 'You can enter marks only for your assigned class and subject.');
            abort_if(in_array($exam->status, ['completed', 'cancelled'], true), 422, 'Marks cannot be changed after an exam is completed or cancelled.');
        }
        if ($creating) {
            foreach (['created_by', 'entered_by', 'recorded_by', 'received_by', 'issued_by', 'assigned_by'] as $userColumn) {
                if (in_array($userColumn, $row->getFillable(), true) && empty($data[$userColumn])) {
                    $data[$userColumn] = $request->user()->id;
                }
            }
            if (! empty($this->resource['reference'])) {
                [$column, $rule] = $this->resource['reference'];
                if (empty($data[$column])) {
                    $data[$column] = ReferenceNumber::next($row, $column, $rule);
                }
            }
        } else {
            unset($data['branch_id']);   // moving a record to another branch goes through transfers
        }
        $data = SchoolRecordHooks::before($this->slug, $row, $data, $input);
        $this->checkSameBranch($row->getTable(), $data);
        $old = $creating ? null : $row->getOriginal();
        $row->fill($data)->save();
        if ($this->slug === 'periods') {
            // Timetable keeps the times required by schema.sql, synchronized from its period master.
            \App\Models\Timetable::withoutBranchScope()
                ->where('branch_id', $row->branch_id)
                ->where('period_no', $row->period_no)
                ->update(['start_time' => $row->start_time, 'end_time' => $row->end_time]);
        }
        SchoolRecordHooks::after($this->slug, $row, $input, $old);
        $row->refresh();   // generated columns and trigger results
        $this->logActivity(class_basename($row) . ($creating ? ' was created' : ' was updated'), $row, array_filter(['old' => $old, 'attributes' => $row->getAttributes()]), $creating ? 'created' : 'updated');
    }

    public function index(Request $request)
    {
        $this->boot($request);
        $this->allow($request, 'view');
        if ($this->slug === 'accounts') {
            \App\Models\Account::recalculateBalances();
        }

        $query = $this->scopeForTeacher($this->model::query(), $request);
        // simple equality filters: ?class_id=3&status=active
        foreach ($request->query() as $key => $value) {
            if (is_scalar($value) && $value !== '' && in_array($key, $this->sortableFields, true)) {
                $query->where($query->getModel()->getTable() . '.' . $key, $value);
            }
        }
        $query = $this->applyApiFilters($query, $request, $this->searchableFields, $this->sortableFields, $this->defaultSortField, $request->input('sort_direction', 'desc'));
        if ($this->relationships) {
            $query->with($this->relationships);
        }
        if ($request->boolean('all')) {
            return $this->successResponse($query->limit(50000)->get(), 'Data retrieved successfully');
        }
        return $this->paginateResponse($query, $request);
    }

    /**
     * Several lists in ONE request (the screens' start-up load):
     * {"requests":[{"key":"teachers","resource":"staff","query":"staff_type=teacher"}, …]}.
     * Answers {"data":{"teachers":[…], …}} — keyed by "key" (default: the resource name), so one table can be asked
     * for twice with different filters. A list the user may not view comes back as null instead of failing the batch.
     */
    public function batch(Request $request)
    {
        $request->validate(['requests' => 'required|array|max:100', 'requests.*.resource' => 'required|string']);
        @ini_set('memory_limit', '1024M');
        @set_time_limit(300);
        $out = [];
        $errors = [];
        foreach ($request->input('requests') as $item) {
            $slug = (string) $item['resource'];
            $key = (string) ($item['key'] ?? $slug);
            parse_str((string) ($item['query'] ?? ''), $params);
            $sub = Request::create('/', 'GET', array_merge($params, ['all' => 1]));
            $sub->setUserResolver(fn () => $request->user());
            $worker = new static();
            try {
                if (! config("school.resources.{$slug}")) { $out[$key] = null; continue; }
                $worker->boot($sub, $slug);
                $worker->allow($sub, 'view');
                if ($slug === 'accounts') {
                    \App\Models\Account::recalculateBalances();
                }
                $out[$key] = $worker->listQuery($sub)->limit(50000)->get();
            } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
                $out[$key] = null;   // no permission
            } catch (\Throwable $e) {
                $out[$key] = [];
                $errors[$key] = 'This resource could not be loaded.';
                Log::error('School batch resource failed', [
                    'resource' => $slug,
                    'key' => $key,
                    'user_id' => $request->user()?->id,
                    'exception' => $e,
                ]);
            }
        }
        return response()->json(['success' => true, 'data' => $out, 'errors' => $errors]);
    }

    /** The list query of index() (branch scope, ?column=value filters, search, sort, relations). */
    protected function listQuery(Request $request)
    {
        $query = $this->scopeForTeacher($this->model::query(), $request);
        foreach ($request->query() as $key => $value) {
            if (is_scalar($value) && $value !== '' && in_array($key, $this->sortableFields, true)) {
                $query->where($query->getModel()->getTable() . '.' . $key, $value);
            }
        }
        $query = $this->applyApiFilters($query, $request, $this->searchableFields, $this->sortableFields, $this->defaultSortField, $request->input('sort_direction', 'desc'));
        if ($this->relationships) {
            $query->with($this->relationships);
        }
        return $query;
    }

    /** Restrict a Teacher Portal user to rows connected to their real assignments. */
    protected function scopeForTeacher($query, Request $request)
    {
        $user = $request->user();
        if (! $user?->can('view teacher portal')) return $query;

        // Teacher Portal is an extra workspace, not an instruction to turn an
        // administrator into a teacher. An admin may deliberately be granted
        // the portal permission for testing and must still see normal school
        // records. Likewise, granting a teacher Staff CRUD is an explicit
        // decision to let that user administer the complete staff register.
        if ($user->hasRole('admin')) return $query;
        if ($this->slug === 'staff' && $user->canAny(['create staff', 'edit staff', 'delete staff'])) return $query;

        $staff = $user->staff;
        if (! $staff || $staff->status !== 'active') return $query->whereRaw('1 = 0');
        return match ($this->slug) {
            'staff' => $query->where('id', $staff->id),
            'teacher-classes' => $query->where('staff_id', $staff->id),
            'timetable', 'student-attendance', 'staff-leaves' => $query->where('staff_id', $staff->id),
            'classes' => $query->whereExists(function ($sub) use ($staff) {
                $sub->selectRaw('1')->from('teacher_classes as tc')->whereColumn('tc.class_id', 'classes.id')
                    ->where('tc.staff_id', $staff->id)->where('tc.status', 'active');
            }),
            'subjects' => $query->whereExists(function ($sub) use ($staff) {
                $sub->selectRaw('1')->from('teacher_classes as tc')->whereColumn('tc.subject_id', 'subjects.id')
                    ->where('tc.staff_id', $staff->id)->where('tc.status', 'active');
            }),
            'student-enrollments' => $query->whereExists(function ($sub) use ($staff) {
                $sub->selectRaw('1')->from('teacher_classes as tc')
                    ->whereColumn('tc.class_id', 'student_enrollments.class_id')
                    ->whereColumn('tc.academic_year_id', 'student_enrollments.academic_year_id')
                    ->where('tc.staff_id', $staff->id)->where('tc.status', 'active');
            }),
            'exam-schedules' => $query->whereExists(function ($sub) use ($staff) {
                $sub->selectRaw('1')->from('teacher_classes as tc')->join('exams as e', 'e.academic_year_id', '=', 'tc.academic_year_id')
                    ->whereColumn('tc.class_id', 'exam_schedules.class_id')->whereColumn('tc.subject_id', 'exam_schedules.subject_id')
                    ->whereColumn('e.id', 'exam_schedules.exam_id')->where('tc.staff_id', $staff->id)->where('tc.status', 'active');
            }),
            'notices' => $query->where('status', 'published'),
            'results' => $query->whereExists(function ($sub) use ($staff) {
                $sub->selectRaw('1')->from('teacher_classes as tc')
                    ->whereColumn('tc.class_id', 'results.class_id')
                    ->whereColumn('tc.subject_id', 'results.subject_id')
                    ->whereColumn('tc.academic_year_id', 'results.academic_year_id')
                    ->where('tc.staff_id', $staff->id)->where('tc.status', 'active');
            }),
            'students' => $query->whereExists(function ($sub) use ($staff) {
                $sub->selectRaw('1')->from('student_enrollments as se')
                    ->join('teacher_classes as tc', function ($join) use ($staff) {
                        $join->on('tc.class_id', '=', 'se.class_id')->on('tc.academic_year_id', '=', 'se.academic_year_id')
                            ->where('tc.staff_id', '=', $staff->id)->where('tc.status', '=', 'active');
                    })->whereColumn('se.student_id', 'students.id')->where('se.status', 'active');
            }),
            default => $query,
        };
    }

    public function showRow(Request $request, string $resource, $id)
    {
        $this->boot($request);
        $this->allow($request, 'view');
        $row = $this->scopeForTeacher($this->model::query(), $request)->with($this->relationships)->find($id);
        return $row ? $this->successResponse($row) : $this->notFoundResponse();
    }

    public function store(Request $request)
    {
        $this->boot($request);
        $this->allow($request, 'create');
        $row = new $this->model;
        return $this->guard(function () use ($row, $request) {
            $this->saveRow($row, $request->all(), $request);
            return $this->createdResponse($row->load($this->relationships));
        });
    }

    public function updateRow(Request $request, string $resource, $id)
    {
        $this->boot($request);
        $this->allow($request, 'edit');
        $row = $this->scopeForTeacher($this->model::query(), $request)->find($id);
        if (! $row) {
            return $this->notFoundResponse();
        }
        return $this->guard(function () use ($row, $request) {
            $this->saveRow($row, $request->all(), $request);
            return $this->successResponse($row->load($this->relationships), 'Record updated successfully');
        });
    }

    /**
     * POST /school/{resource}/bulk  { rows: [...], replace?: bool }
     * Saves many rows in one transaction (attendance of a class, marks of an exam, a generated timetable …).
     * A row with "id" updates that record; otherwise the resource's natural key (config "upsert_by")
     * finds an existing record, else a new one is created. "replace" (timetable) first removes the
     * current rows of the branch. Nothing is saved when one row fails; the error names the row.
     */
    public function bulk(Request $request, string $resource)
    {
        $this->boot($request);
        $rows = $request->input('rows');
        $replace = $request->boolean('replace');
        abort_unless(
            is_array($rows) && count($rows) <= 5000 && ($replace || count($rows) > 0),
            422,
            $replace ? 'Send no more than 5000 rows.' : 'Send between 1 and 5000 rows.'
        );
        $this->allow($request, 'create');
        $this->allow($request, 'edit');
        if ($replace) {
            abort_unless(! empty($this->resource['replaceable']), 422, 'This list cannot be replaced at once.');
            $this->allow($request, 'delete');
        }
        $keys = $this->resource['upsert_by'] ?? [];

        return $this->guard(function () use ($rows, $replace, $keys, $request) {
            if ($replace) {
                $this->model::query()->get()->each->delete();
            }
            $saved = [];
            foreach (array_values($rows) as $index => $input) {
                try {
                    $row = null;
                    if (! empty($input['id'])) {
                        $row = $this->model::find($input['id']) ?? abort(422, 'Record ' . $input['id'] . ' was not found.');
                    } elseif ($keys && collect($keys)->every(fn ($k) => array_key_exists($k, $input))) {
                        $row = $this->model::query()->where(collect($keys)->mapWithKeys(fn ($k) => [$k => $input[$k]])->all())->first();
                    }
                    $row ??= new $this->model;
                    $this->saveRow($row, $input, $request);
                    $saved[] = $row;
                } catch (QueryException $e) {
                    throw new \DomainException('Row ' . ($index + 1) . ': ' . $this->explain($e));
                } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
                    throw new \DomainException('Row ' . ($index + 1) . ': ' . $e->getMessage());
                }
            }
            $ids = collect($saved)->pluck('id');
            $fresh = $this->model::query()->whereIn('id', $ids)->with($this->relationships)->get();
            return $this->successResponse($fresh, count($saved) . ' records saved');
        });
    }

    public function destroyRow(Request $request, string $resource, $id)
    {
        $this->boot($request);
        $this->allow($request, 'delete');
        if (! empty($this->resource['money'])) {
            return $this->errorResponse('Money records are never deleted. Change the status to "cancelled" instead.', [], 422);
        }
        $row = $this->model::find($id);
        if (! $row) {
            return $this->notFoundResponse();
        }
        $reason = $request->input('reason');
        return $this->guard(function () use ($row, $reason) {
            $accountIds = array_filter([
                $row->getAttribute('account_id'),
                $row->getAttribute('from_account_id'),
                $row->getAttribute('to_account_id'),
            ], fn ($v) => $v !== null && $v !== '');
            $row->delete();
            if ($accountIds) {
                \App\Models\Account::recalculateBalances(...array_map('intval', $accountIds));
            }
            $this->logActivity(class_basename($row) . ' was deleted', $row, ['old' => $row->getOriginal(), 'reason' => $reason], 'deleted');
            return $this->noContentResponse('Record deleted successfully');
        });
    }

    public function trashed(Request $request)
    {
        $this->boot($request);
        $this->allow($request, 'view');
        abort_unless(in_array(SoftDeletes::class, class_uses_recursive($this->model), true), 404, 'This list has no trash.');
        return parent::trashed($request);
    }

    public function restoreRow(Request $request, string $resource, $id)
    {
        $this->boot($request);
        $this->allow($request, 'edit');
        abort_unless(in_array(SoftDeletes::class, class_uses_recursive($this->model), true), 404, 'This list has no trash.');
        return $this->guard(fn () => parent::restore($id));
    }

    /**
     * Every *_id value must point at a record the current branch can see (a class, student, account …
     * of another branch is rejected), using the table's foreign keys.
     */
    protected function checkSameBranch(string $table, array $data): void
    {
        static $models = null;
        $models ??= collect(config('school.resources'))->mapWithKeys(fn ($r) => [(new $r['model'])->getTable() => $r['model']])->all()
            + ['branches' => null, 'users' => null, 'roles' => null, 'organizations' => null];
        static $foreignKeys = [], $seen = [];
        $foreignKeys[$table] ??= Schema::getForeignKeys($table);
        foreach ($foreignKeys[$table] as $fk) {
            $column = $fk['columns'][0];
            $model = $models[$fk['foreign_table']] ?? null;
            if (! $model || empty($data[$column]) || $fk['foreign_columns'][0] !== 'id') {
                continue;
            }
            $key = $model . '#' . $data[$column];
            if (! ($seen[$key] ??= $model::query()->whereKey($data[$column])->exists())) {
                throw new \DomainException('The selected ' . str_replace('_', ' ', preg_replace('/_id$/', '', $column)) . ' does not exist in this branch.');
            }
        }
    }

    /** Run a write and translate database rule violations into a readable 422. */
    protected function guard(callable $write)
    {
        try {
            return DB::transaction($write);
        } catch (\DomainException $e) {
            return $this->errorResponse($e->getMessage(), [], 422);
        } catch (QueryException $e) {
            return $this->errorResponse($this->explain($e), [], 422);
        }
    }

    protected function explain(QueryException $e): string
    {
        $code = $e->errorInfo[1] ?? null;
        $message = $e->errorInfo[2] ?? $e->getMessage();
        return match (true) {
            $e->errorInfo[0] === '45000' => $message,                                   // SIGNAL from a trigger
            $code === 1062 => 'This record already exists (' . (preg_match("/for key '([^']+)'/", $message, $m) ? $m[1] : 'duplicate') . ').',
            $code === 1451 => 'This record is used by other records and cannot be removed.',
            $code === 1452 => 'A selected item does not exist (or belongs to another branch / academic year).',
            in_array($code, [3819, 4025], true) => 'A value breaks a rule: ' . (preg_match('/`?(chk_\w+)`?/', $message, $m) ? $m[1] : $message),
            $code === 1048 => 'A required field is missing: ' . (preg_match("/Column '([^']+)'/", $message, $m) ? $m[1] : ''),
            default => $message,
        };
    }
}
