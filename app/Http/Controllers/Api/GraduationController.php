<?php

namespace App\Http\Controllers\Api;

use App\Models\AcademicYear;
use App\Models\Graduation;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentEnrollment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Settings → Graduation. Graduating a class marks every active student enrolled in it for that academic year
 * as graduated (student and enrollment) and keeps a batch record so it can be undone.
 */
class GraduationController extends BaseController
{
    private function guardPermission(Request $request): void
    {
        abort_unless($request->user()->can('edit students') || $request->user()->can('manage settings'), 403, 'You need the "edit students" permission.');
    }

    /** GET /school/graduations */
    public function list(Request $request)
    {
        abort_unless($request->user()->can('view students'), 403, 'You need the "view students" permission.');
        $rows = Graduation::with(['schoolClass:id,code,name', 'academicYear:id,name,start_date,end_date', 'editor:id,name', 'createdByUser:id,name'])
            ->orderByDesc('graduated_on')->orderByDesc('id')->get();
        return $this->successResponse($rows, 'Graduations retrieved successfully');
    }

    /** POST /school/graduations  { class_id | class_code, academic_year_id | academic_year ("2026/27") } */
    public function store(Request $request)
    {
        $this->guardPermission($request);
        $class = $this->findClass($request);
        $year = $this->findYear($request);

        abort_if(Graduation::where('class_id', $class->id)->where('academic_year_id', $year->id)->exists(), 422, "{$class->name} has already been graduated for {$year->name}. Undo that batch first.");
        $students = StudentEnrollment::where('class_id', $class->id)->where('academic_year_id', $year->id)->where('status', 'active')
            ->whereHas('student', fn ($q) => $q->where('status', 'active'))->pluck('student_id')->all();
        abort_if(! $students, 422, "{$class->name} has no active students in {$year->name}.");

        $label = $year->start_date->format('Y') . '/' . $year->end_date->format('y');
        $batch = DB::transaction(function () use ($class, $year, $students, $request, $label) {
            $now = now()->toDateString();
            Student::whereIn('id', $students)->update(['status' => 'graduated', 'status_date' => $now, 'status_reason' => "Graduated {$label}", 'updated_by' => $request->user()->id]);
            StudentEnrollment::withoutBranchScope()->whereIn('student_id', $students)->where('class_id', $class->id)->where('academic_year_id', $year->id)
                ->update(['status' => 'graduated', 'updated_by' => $request->user()->id]);
            return Graduation::create([
                'class_id' => $class->id, 'academic_year_id' => $year->id, 'graduated_on' => $now,
                'student_count' => count($students), 'student_ids' => $students, 'created_by' => $request->user()->id,
            ]);
        });
        $this->logActivity("Class {$class->name} graduated ({$label})", $batch, ['students' => count($students)], 'graduated');
        return $this->createdResponse($batch->load(['schoolClass:id,code,name', 'academicYear:id,name,start_date,end_date', 'editor:id,name']), count($students) . " students of {$class->name} graduated");
    }

    /** DELETE /school/graduations/{id} — undo: the students and their enrollments become active again. */
    public function destroy($id)
    {
        $request = request();
        $this->guardPermission($request);
        $batch = Graduation::with('schoolClass:id,name')->findOrFail($id);
        DB::transaction(function () use ($batch, $request) {
            $ids = $batch->student_ids ?: [];
            Student::whereIn('id', $ids)->where('status', 'graduated')->update(['status' => 'active', 'status_date' => now()->toDateString(), 'status_reason' => null, 'updated_by' => $request->user()->id]);
            StudentEnrollment::withoutBranchScope()->whereIn('student_id', $ids)->where('class_id', $batch->class_id)->where('academic_year_id', $batch->academic_year_id)
                ->where('status', 'graduated')->update(['status' => 'active', 'updated_by' => $request->user()->id]);
            $batch->delete();
        });
        $this->logActivity("Graduation of {$batch->schoolClass?->name} was undone", $batch, ['students' => $batch->student_count, 'reason' => $request->input('reason')], 'undone');
        return $this->noContentResponse('Graduation undone');
    }

    private function findClass(Request $request): SchoolClass
    {
        $class = $request->filled('class_id') ? SchoolClass::find($request->input('class_id')) : SchoolClass::where('code', $request->input('class_code'))->first();
        abort_unless($class, 422, 'Choose a class of this branch.');
        return $class;
    }

    private function findYear(Request $request): AcademicYear
    {
        if ($request->filled('academic_year_id')) {
            $year = AcademicYear::find($request->input('academic_year_id'));
        } else {
            // the screens name a year "2026/27"
            [$start, $end] = array_pad(explode('/', (string) $request->input('academic_year')), 2, null);
            $year = AcademicYear::query()->whereYear('start_date', (int) $start)->get()->first(fn ($y) => $y->end_date->format('y') === $end);
        }
        abort_unless($year, 422, 'Choose an academic year of this branch.');
        return $year;
    }
}
