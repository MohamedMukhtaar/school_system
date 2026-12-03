<?php

namespace App\Http\Controllers\Api;

use App\Models\AcademicYear;
use App\Models\Branch;
use App\Models\Level;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\StudentTransfer;
use App\Models\User;
use App\Support\CurrentBranch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Moving students between classes (table `transfers`, student_enrollments):
 *  - change class: one student moves to another class of the same academic year (transfer_type = class);
 *  - promote class: every student of a class moves to a class of another grade in the next academic year
 *    (transfer_type = academic); the old enrollment becomes "promoted" and a new one is created.
 * Both can be undone from the Class Changes page.
 */
class PromotionController extends BaseController
{
    private function guard(Request $request): void
    {
        abort_unless(
            $request->user()->can('edit transfers') || $request->user()->can('edit student enrollments') || $request->user()->can('edit students'),
            403,
            'You need permission to edit student transfers or enrollments.'
        );
    }

    /** POST /school/students/{id}/change-class  { class_id, reason?, date? } */
    public function changeClass(Request $request, $id)
    {
        $this->guard($request);
        $data = $request->validate(['class_id' => 'required|integer', 'reason' => 'nullable|string|max:1000', 'date' => 'nullable|date']);
        $student = Student::findOrFail($id);
        $to = SchoolClass::findOrFail($data['class_id']);
        $yearId = AcademicYear::where('is_current', true)->value('id');
        abort_unless($yearId, 422, 'Configure a current academic year first.');
        $enrollment = StudentEnrollment::where('student_id', $student->id)->where('academic_year_id', $yearId)->first();
        abort_unless($enrollment, 422, "{$student->first_name} is not enrolled in the current academic year. Use Promote Class to move to a new year.");
        abort_if($enrollment->class_id == $to->id, 422, "{$student->first_name} is already in {$to->name}.");
        abort_if($enrollment->status !== 'active', 422, "{$student->first_name}'s enrollment is {$enrollment->status}. Undo the promotion first to change the class.");
        $this->checkRoom($to, $yearId, 1);

        $transfer = DB::transaction(function () use ($student, $to, $enrollment, $data, $request) {
            $from = $enrollment->class_id;
            $enrollment->update(['class_id' => $to->id, 'status' => 'active', 'roll_no' => $this->nextRoll($to)]);
            return StudentTransfer::create([
                'transfer_type' => 'class', 'student_id' => $student->id, 'from_class_id' => $from, 'to_class_id' => $to->id,
                'from_branch_id' => $student->branch_id, 'to_branch_id' => $student->branch_id,
                'from_academic_year_id' => $enrollment->academic_year_id, 'to_academic_year_id' => $enrollment->academic_year_id,
                'transfer_date' => $data['date'] ?? now()->toDateString(), 'reason' => $data['reason'] ?? null,
                'approved_by' => $request->user()->id, 'status' => 'approved',
            ]);
        });
        $this->logActivity("{$student->first_name} {$student->last_name} moved to {$to->name}", $transfer, ['reason' => $data['reason'] ?? null], 'updated');
        return $this->successResponse($this->present($transfer), "{$student->first_name} {$student->last_name} moved to {$to->name}");
    }

    /**
     * POST /school/promotions
     * { from_class_id, to_academic_year_id, to_class_id? | to_level_id?, student_ids?: [], date? }
     * Without to_class_id the permanent class of that grade with the same section is used.
     */
    public function promote(Request $request)
    {
        $this->guard($request);
        $data = $request->validate([
            'from_class_id' => 'required|integer', 'to_academic_year_id' => 'required|integer',
            'to_class_id' => 'nullable|integer', 'to_level_id' => 'nullable|integer',
            'student_ids' => 'nullable|array', 'student_ids.*' => 'integer', 'date' => 'nullable|date',
        ]);
        $from = SchoolClass::findOrFail($data['from_class_id']);
        $year = AcademicYear::findOrFail($data['to_academic_year_id']);
        $fromYearId = AcademicYear::where('is_current', true)->value('id');
        abort_unless($fromYearId, 422, 'Configure a current academic year first.');
        abort_if($year->id == $fromYearId, 422, 'Choose the next academic year. To move students inside the same year, use Change Class.');

        $students = StudentEnrollment::where('class_id', $from->id)->where('academic_year_id', $fromYearId)->where('status', 'active')
            ->whereHas('student', fn ($q) => $q->where('status', 'active'))
            ->when(! empty($data['student_ids']), fn ($q) => $q->whereIn('student_id', $data['student_ids']))
            ->pluck('student_id')->all();
        abort_if(! $students, 422, "{$from->name} has no active students to promote.");
        $already = StudentEnrollment::where('academic_year_id', $year->id)->whereIn('student_id', $students)->count();
        abort_if($already, 422, "{$already} of these students already have a class in {$year->name}.");

        $result = DB::transaction(function () use ($from, $fromYearId, $year, $students, $data, $request) {
            $to = ! empty($data['to_class_id'])
                ? SchoolClass::findOrFail($data['to_class_id'])
                : $this->classFor($from, (int) ($data['to_level_id'] ?? 0));
            $this->checkRoom($to, $year->id, count($students));
            $date = $data['date'] ?? now()->toDateString();
            $roll = (int) StudentEnrollment::where('class_id', $to->id)->where('academic_year_id', $year->id)->selectRaw('MAX(CAST(roll_no AS UNSIGNED)) AS max_roll')->value('max_roll');
            foreach ($students as $studentId) {
                StudentEnrollment::withoutBranchScope()->where('student_id', $studentId)->where('academic_year_id', $fromYearId)->update(['status' => 'promoted', 'updated_by' => $request->user()->id]);
                StudentEnrollment::create([
                    'student_id' => $studentId, 'class_id' => $to->id, 'academic_year_id' => $year->id,
                    'roll_no' => (string) ++$roll, 'enrolled_date' => $date, 'status' => 'active',
                ]);
                StudentTransfer::create([
                    'transfer_type' => 'academic', 'student_id' => $studentId, 'from_class_id' => $from->id, 'to_class_id' => $to->id,
                    'from_branch_id' => $from->branch_id, 'to_branch_id' => $to->branch_id,
                    'from_academic_year_id' => $fromYearId, 'to_academic_year_id' => $year->id,
                    'transfer_date' => $date, 'reason' => null, 'approved_by' => $request->user()->id, 'status' => 'approved',
                ]);
            }
            return $to;
        });
        $this->logActivity("Class {$from->name} promoted to {$result->name} ({$year->name})", $result, ['students' => count($students)], 'promoted');
        return $this->successResponse(['class' => $result, 'students' => count($students)], count($students) . " students of {$from->name} moved to {$result->name} ({$year->name})");
    }

    /** Target branch context (current academic year and active classes) for the Branch Transfer form. */
    public function branchTransferOptions(Request $request, $branch)
    {
        $this->guard($request);
        $target = Branch::findOrFail($branch);
        abort_unless($target->status === 'active', 422, 'The target branch is not active.');
        abort_unless($request->user()->canAccessBranch($target->id), 403, 'You do not have access to the target branch.');

        $year = AcademicYear::withoutBranchScope()
            ->where('branch_id', $target->id)->where('is_current', true)->first();
        abort_unless($year, 422, "{$target->name} has no current academic year. Configure it before transferring a student.");

        $classes = SchoolClass::withoutBranchScope()
            ->where('branch_id', $target->id)->where('status', 'active')
            ->with(['room' => fn ($query) => $query->withoutGlobalScope('branch')->select('id', 'name', 'capacity')])->orderBy('name')->get()
            ->map(fn (SchoolClass $class) => [
                'id' => $class->id,
                'name' => $class->name,
                'level_id' => $class->level_id,
                'room' => $class->room?->name,
                'capacity' => (int) ($class->room?->capacity ?? 0),
            ]);

        return $this->successResponse([
            'branch' => ['id' => $target->id, 'name' => $target->name, 'code' => $target->code],
            'academic_year' => ['id' => $year->id, 'name' => $year->name, 'start_date' => $year->start_date?->format('Y-m-d'), 'end_date' => $year->end_date?->format('Y-m-d')],
            'classes' => $classes,
        ]);
    }

    /** POST /school/students/{id}/branch-transfer — move a student and create the target-branch enrollment. */
    public function branchTransfer(Request $request, $id)
    {
        $this->guard($request);
        abort_if(app(CurrentBranch::class)->isAll(), 422, 'Choose the source branch before making a branch transfer.');
        $data = $request->validate([
            'to_branch_id' => ['required', 'integer', 'exists:branches,id'],
            'to_class_id' => ['required', 'integer', 'exists:classes,id'],
            'date' => ['nullable', 'date'],
            'reason' => ['required', 'string', 'min:3', 'max:1000'],
        ]);
        $student = Student::findOrFail($id);
        $fromBranch = app(CurrentBranch::class)->get() ?: Branch::find($student->branch_id);
        abort_unless($fromBranch && (int) $student->branch_id === (int) $fromBranch->id, 422, 'This student does not belong to the selected source branch.');
        abort_if($student->status !== 'active', 422, 'Only active students can be transferred to another branch.');

        $toBranch = Branch::findOrFail($data['to_branch_id']);
        abort_unless($toBranch->status === 'active', 422, 'The target branch is not active.');
        abort_unless($request->user()->canAccessBranch($toBranch->id), 403, 'You do not have access to the target branch.');
        abort_if($fromBranch->id === $toBranch->id, 422, 'Choose a different branch. Use Class Transfer to move a student within this branch.');

        $sourceYear = AcademicYear::withoutBranchScope()->where('branch_id', $fromBranch->id)->where('is_current', true)->first();
        $targetYear = AcademicYear::withoutBranchScope()->where('branch_id', $toBranch->id)->where('is_current', true)->first();
        abort_unless($sourceYear, 422, "{$fromBranch->name} has no current academic year.");
        abort_unless($targetYear, 422, "{$toBranch->name} has no current academic year.");
        $sourceEnrollment = StudentEnrollment::withoutBranchScope()
            ->where('student_id', $student->id)->where('academic_year_id', $sourceYear->id)->where('status', 'active')->first();
        abort_unless($sourceEnrollment, 422, 'This student has no active enrollment in the source branch.');

        $toClass = SchoolClass::withoutBranchScope()->whereKey($data['to_class_id'])->where('branch_id', $toBranch->id)->where('status', 'active')->first();
        abort_unless($toClass, 422, 'Choose an active class belonging to the target branch.');
        $alreadyEnrolled = StudentEnrollment::withoutBranchScope()
            ->where('student_id', $student->id)->where('academic_year_id', $targetYear->id)->exists();
        abort_if($alreadyEnrolled, 422, "This student already has an enrollment in {$toBranch->name}'s current academic year.");
        $this->checkRoom($toClass, $targetYear->id, 1);

        $transfer = DB::transaction(function () use ($student, $fromBranch, $toBranch, $sourceYear, $targetYear, $sourceEnrollment, $toClass, $data, $request) {
            $date = $data['date'] ?? now()->toDateString();
            $sourceEnrollment->update(['status' => 'transferred']);
            $student->update(['branch_id' => $toBranch->id, 'status' => 'active']);
            StudentEnrollment::create([
                'student_id' => $student->id,
                'class_id' => $toClass->id,
                'academic_year_id' => $targetYear->id,
                'roll_no' => $this->nextRoll($toClass, $targetYear->id),
                'enrolled_date' => $date,
                'status' => 'active',
            ]);
            $this->moveLinkedStudentUser($student->user_id, $toBranch->id);
            return StudentTransfer::withoutBranchScope()->create([
                'transfer_type' => 'branch', 'student_id' => $student->id,
                'from_branch_id' => $fromBranch->id, 'to_branch_id' => $toBranch->id,
                'from_class_id' => $sourceEnrollment->class_id, 'to_class_id' => $toClass->id,
                'from_academic_year_id' => $sourceYear->id, 'to_academic_year_id' => $targetYear->id,
                'transfer_date' => $date, 'reason' => $data['reason'], 'approved_by' => $request->user()->id, 'status' => 'approved',
            ]);
        });
        $this->logActivity("{$student->first_name} {$student->last_name} transferred from {$fromBranch->name} to {$toBranch->name}", $transfer, ['reason' => $data['reason']], 'transferred');
        return $this->successResponse($this->present($transfer), "{$student->first_name} {$student->last_name} transferred to {$toBranch->name}");
    }

    /** POST /school/transfers/{id}/undo — restore a class, academic, or branch transfer when still safe. */
    public function undo(Request $request, $id)
    {
        $this->guard($request);
        $transfer = StudentTransfer::withoutBranchScope()->findOrFail($id);
        $currentBranch = app(CurrentBranch::class)->id();
        $belongsHere = in_array((int) $currentBranch, [(int) $transfer->from_branch_id, (int) $transfer->to_branch_id], true)
            || (! $transfer->from_branch_id && (int) Student::withoutBranchScope()->whereKey($transfer->student_id)->value('branch_id') === (int) $currentBranch);
        abort_unless($belongsHere, 403, 'This transfer does not belong to the selected branch.');
        abort_unless($transfer->status === 'approved', 422, 'This change was already undone.');
        DB::transaction(function () use ($transfer) {
            if ($transfer->transfer_type === 'class') {
                StudentEnrollment::withoutBranchScope()->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->to_academic_year_id)
                    ->where('class_id', $transfer->to_class_id)->update(['class_id' => $transfer->from_class_id]);
            } elseif ($transfer->transfer_type === 'academic') {
                // (enrollment updates skip the branch filter: the class-count trigger cannot run inside a query on classes)
                $results = DB::table('results')->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->to_academic_year_id)->exists();
                abort_if($results, 422, 'Marks are already entered for this student in the new year; the promotion cannot be undone.');
                StudentEnrollment::withoutBranchScope()->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->to_academic_year_id)->delete();
                StudentEnrollment::withoutBranchScope()->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->from_academic_year_id)->update(['status' => 'active']);
            } else {
                $currentBranch = app(CurrentBranch::class)->id();
                abort_unless((int) $currentBranch === (int) $transfer->to_branch_id, 422, 'Switch to the destination branch before undoing a branch transfer.');
                $results = DB::table('results')->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->to_academic_year_id)->exists();
                abort_if($results, 422, 'Marks are already entered in the destination branch; the transfer cannot be undone.');
                $student = Student::withoutBranchScope()->findOrFail($transfer->student_id);
                StudentEnrollment::withoutBranchScope()->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->to_academic_year_id)
                    ->where('class_id', $transfer->to_class_id)->update(['status' => 'transferred']);
                StudentEnrollment::withoutBranchScope()->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->from_academic_year_id)
                    ->where('class_id', $transfer->from_class_id)->update(['status' => 'active']);
                $student->update(['branch_id' => $transfer->from_branch_id, 'status' => 'active']);
                $this->moveLinkedStudentUser($student->user_id, (int) $transfer->from_branch_id);
            }
            $transfer->update(['status' => 'rejected']);
        });
        $this->logActivity('Class change was undone', $transfer, ['reason' => $request->input('reason')], 'undone');
        return $this->successResponse($this->present($transfer->fresh()), 'Change undone');
    }

    /** The permanent class of the target grade with the same section. */
    private function classFor(SchoolClass $from, int $levelId): SchoolClass
    {
        $current = Level::find($from->level_id);
        $level = $levelId ? Level::findOrFail($levelId) : Level::where('order_no', '>', (int) $current?->order_no)->orderBy('order_no')->first();
        abort_unless($level, 422, "{$from->name} is in the last grade. Use Settings → Graduation for leaving students.");
        $existing = SchoolClass::where('level_id', $level->id)->where('section', $from->section)->first();
        if ($existing) {
            return $existing;
        }
        abort_unless($existing, 422, "Create {$level->name} - {$from->section} in Classes before promoting students.");
        return $existing;
    }

    private function checkRoom(SchoolClass $class, int $academicYearId, int $adding): void
    {
        $capacity = (int) $class->room()->withoutGlobalScope('branch')->value('capacity');
        $count = StudentEnrollment::withoutBranchScope()->where('class_id', $class->id)->where('academic_year_id', $academicYearId)->where('status', 'active')->count();
        abort_if($capacity && $count + $adding > $capacity, 422, "{$class->name}'s room has space for " . max(0, $capacity - $count) . " more students (room capacity {$capacity}).");
    }

    private function nextRoll(SchoolClass $class, ?int $academicYearId = null): string
    {
        $yearId = $academicYearId ?? AcademicYear::where('is_current', true)->value('id');
        $highest = (int) StudentEnrollment::withoutBranchScope()->where('class_id', $class->id)->where('academic_year_id', $yearId)->selectRaw('MAX(CAST(roll_no AS UNSIGNED)) AS max_roll')->value('max_roll');
        return (string) ($highest + 1);
    }

    /** A student's login must follow the student to the target branch. */
    private function moveLinkedStudentUser(?int $userId, int $branchId): void
    {
        if (! $userId) return;
        DB::table('user_branch')->where('user_id', $userId)->update(['is_primary' => false, 'updated_at' => now()]);
        DB::table('user_branch')->updateOrInsert(
            ['user_id' => $userId, 'branch_id' => $branchId],
            ['is_primary' => true, 'joined_at' => now()->toDateString(), 'updated_at' => now(), 'created_at' => now()]
        );
        User::whereKey($userId)->update(['branch_id' => $branchId]);
    }

    private function present(StudentTransfer $t): StudentTransfer
    {
        return $t->load(['student:id,first_name,last_name,admission_no', 'approvedByUser:id,name']);
    }
}
