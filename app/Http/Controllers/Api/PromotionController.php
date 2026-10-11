<?php

namespace App\Http\Controllers\Api;

use App\Models\AcademicYear;
use App\Models\Level;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\StudentTransfer;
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
        abort_unless($request->user()->can('edit student enrollments') || $request->user()->can('edit students'), 403, 'You need the "edit student enrollments" permission.');
    }

    /** POST /school/students/{id}/change-class  { class_id, reason?, date? } */
    public function changeClass(Request $request, $id)
    {
        $this->guard($request);
        $data = $request->validate(['class_id' => 'required|integer', 'reason' => 'nullable|string|max:1000', 'date' => 'nullable|date']);
        $student = Student::findOrFail($id);
        $to = SchoolClass::findOrFail($data['class_id']);
        $enrollment = StudentEnrollment::where('student_id', $student->id)->where('academic_year_id', $to->academic_year_id)->first();
        abort_unless($enrollment, 422, "{$student->first_name} is not enrolled in {$to->name}'s academic year. Use Promote Class to move to a new year.");
        abort_if($enrollment->class_id == $to->id, 422, "{$student->first_name} is already in {$to->name}.");
        abort_if($enrollment->status !== 'active', 422, "{$student->first_name}'s enrollment is {$enrollment->status}. Undo the promotion first to change the class.");
        $this->checkRoom($to, 1);

        $transfer = DB::transaction(function () use ($student, $to, $enrollment, $data, $request) {
            $from = $enrollment->class_id;
            $enrollment->update(['class_id' => $to->id, 'status' => 'active', 'roll_no' => $this->nextRoll($to)]);
            return StudentTransfer::create([
                'transfer_type' => 'class', 'student_id' => $student->id, 'from_class_id' => $from, 'to_class_id' => $to->id,
                'from_academic_year_id' => $to->academic_year_id, 'to_academic_year_id' => $to->academic_year_id,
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
     * Without to_class_id the class of that grade with the same section is used, or created (copying room, shift and capacity).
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
        abort_if($year->id == $from->academic_year_id, 422, 'Choose the next academic year. To move students inside the same year, use Change Class.');

        $students = StudentEnrollment::where('class_id', $from->id)->where('academic_year_id', $from->academic_year_id)->where('status', 'active')
            ->whereHas('student', fn ($q) => $q->where('status', 'active'))
            ->when(! empty($data['student_ids']), fn ($q) => $q->whereIn('student_id', $data['student_ids']))
            ->pluck('student_id')->all();
        abort_if(! $students, 422, "{$from->name} has no active students to promote.");
        $already = StudentEnrollment::where('academic_year_id', $year->id)->whereIn('student_id', $students)->count();
        abort_if($already, 422, "{$already} of these students already have a class in {$year->name}.");

        $result = DB::transaction(function () use ($from, $year, $students, $data, $request) {
            $to = ! empty($data['to_class_id'])
                ? SchoolClass::findOrFail($data['to_class_id'])
                : $this->classFor($from, $year, (int) ($data['to_level_id'] ?? 0));
            abort_unless($to->academic_year_id == $year->id, 422, "{$to->name} is not a class of {$year->name}.");
            $this->checkRoom($to, count($students));
            $date = $data['date'] ?? now()->toDateString();
            $roll = (int) StudentEnrollment::where('class_id', $to->id)->selectRaw('MAX(CAST(roll_no AS UNSIGNED)) AS max_roll')->value('max_roll');
            foreach ($students as $studentId) {
                StudentEnrollment::withoutBranchScope()->where('student_id', $studentId)->where('academic_year_id', $from->academic_year_id)->update(['status' => 'promoted', 'updated_by' => $request->user()->id]);
                StudentEnrollment::create([
                    'student_id' => $studentId, 'class_id' => $to->id, 'academic_year_id' => $year->id,
                    'roll_no' => (string) ++$roll, 'enrolled_date' => $date, 'status' => 'active',
                ]);
                StudentTransfer::create([
                    'transfer_type' => 'academic', 'student_id' => $studentId, 'from_class_id' => $from->id, 'to_class_id' => $to->id,
                    'from_academic_year_id' => $from->academic_year_id, 'to_academic_year_id' => $year->id,
                    'transfer_date' => $date, 'reason' => null, 'approved_by' => $request->user()->id, 'status' => 'approved',
                ]);
            }
            return $to;
        });
        $this->logActivity("Class {$from->name} promoted to {$result->name} ({$year->name})", $result, ['students' => count($students)], 'promoted');
        return $this->successResponse(['class' => $result, 'students' => count($students)], count($students) . " students of {$from->name} moved to {$result->name} ({$year->name})");
    }

    /** POST /school/transfers/{id}/undo — puts the student back where they were. */
    public function undo(Request $request, $id)
    {
        $this->guard($request);
        $transfer = StudentTransfer::findOrFail($id);
        abort_unless($transfer->status === 'approved', 422, 'This change was already undone.');
        DB::transaction(function () use ($transfer) {
            if ($transfer->transfer_type === 'class') {
                StudentEnrollment::withoutBranchScope()->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->to_academic_year_id)
                    ->where('class_id', $transfer->to_class_id)->update(['class_id' => $transfer->from_class_id]);
            } else {
                // (enrollment updates skip the branch filter: the class-count trigger cannot run inside a query on classes)
                $results = DB::table('results')->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->to_academic_year_id)->exists();
                abort_if($results, 422, 'Marks are already entered for this student in the new year; the promotion cannot be undone.');
                StudentEnrollment::withoutBranchScope()->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->to_academic_year_id)->delete();
                StudentEnrollment::withoutBranchScope()->where('student_id', $transfer->student_id)->where('academic_year_id', $transfer->from_academic_year_id)->update(['status' => 'active']);
            }
            $transfer->update(['status' => 'rejected']);
        });
        $this->logActivity('Class change was undone', $transfer, ['reason' => $request->input('reason')], 'undone');
        return $this->successResponse($this->present($transfer->fresh()), 'Change undone');
    }

    /** The class of the target grade with the same section in the new year; created when missing. */
    private function classFor(SchoolClass $from, AcademicYear $year, int $levelId): SchoolClass
    {
        $current = Level::find($from->level_id);
        $level = $levelId ? Level::findOrFail($levelId) : Level::where('order_no', '>', (int) $current?->order_no)->orderBy('order_no')->first();
        abort_unless($level, 422, "{$from->name} is in the last grade. Use Settings → Graduation for leaving students.");
        $existing = SchoolClass::where('academic_year_id', $year->id)->where('level_id', $level->id)->where('section', $from->section)->first();
        if ($existing) {
            return $existing;
        }
        // class code like the screens make it: "Grade 7" + section A → G7A (a year suffix when that code is taken)
        $stem = collect(preg_split('/\s+/', trim($level->name)))->map(fn ($w) => ctype_digit($w) ? $w : strtoupper(substr($w, 0, 1)))->implode('');
        $base = strtoupper($stem . $from->section);
        $code = SchoolClass::where('code', $base)->exists() ? $base . '-' . $year->start_date->format('y') : $base;
        $class = SchoolClass::create([
            'level_id' => $level->id, 'academic_year_id' => $year->id, 'section' => $from->section, 'name' => "{$level->name} - {$from->section}",
            'code' => $code, 'room_id' => $from->room_id, 'shift_id' => $from->shift_id, 'capacity' => $from->capacity, 'order_no' => $from->order_no, 'status' => 'active',
        ]);
        return $class;
    }

    private function checkRoom(SchoolClass $class, int $adding): void
    {
        $count = StudentEnrollment::where('class_id', $class->id)->where('status', 'active')->count();
        abort_if($class->capacity && $count + $adding > $class->capacity, 422, "{$class->name} has room for " . max(0, $class->capacity - $count) . " more students (capacity {$class->capacity}).");
    }

    private function nextRoll(SchoolClass $class): string
    {
        $highest = (int) StudentEnrollment::where('class_id', $class->id)->selectRaw('MAX(CAST(roll_no AS UNSIGNED)) AS max_roll')->value('max_roll');
        return (string) ($highest + 1);
    }

    private function present(StudentTransfer $t): StudentTransfer
    {
        return $t->load(['student:id,first_name,last_name,admission_no', 'approvedByUser:id,name']);
    }
}
