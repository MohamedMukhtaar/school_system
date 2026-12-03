<?php

namespace App\Http\Controllers\Api;

use App\Models\ClassSubject;
use App\Models\Exam;
use App\Models\ExamSchedule;
use App\Models\ExamSeat;
use App\Models\Room;
use App\Models\SchoolClass;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use App\Models\TeacherClass;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Exam planning, in two parts:
 *  1. the timetable of papers (exam_schedules): which subject each class sits, on which day and session,
 *     generated without class time clashes;
 *  2. the seating (exam_seating): which room and seat every student of those classes goes to.
 */
class ExamPlanController extends BaseController
{
    private function guard(Request $request, string $permission): void
    {
        abort_unless($request->user()->can($permission), 403, "You need the \"{$permission}\" permission.");
    }

    /**
     * POST /school/exams/{id}/generate-schedule
     * { class_ids[], sessions: [{start, end}], days: ["Saturday", …], start_date?, same_time_per_grade?, shuffle? }
     */
    public function generateSchedule(Request $request, $id)
    {
        $this->guard($request, 'create exam schedules');
        $data = $request->validate([
            'class_ids' => 'required|array|min:1', 'class_ids.*' => 'integer',
            'shift_id' => 'required|integer|exists:shifts,id',
            'sessions' => 'required|array|min:1|max:4', 'sessions.*.start' => 'required|date_format:H:i', 'sessions.*.end' => 'required|date_format:H:i',
            'days' => 'required|array|min:1', 'days.*' => 'string',
            'start_date' => 'nullable|date', 'same_time_per_grade' => 'boolean', 'shuffle' => 'boolean',
        ]);
        foreach ($data['sessions'] as $s) abort_unless($s['end'] > $s['start'], 422, "Session {$s['start']}–{$s['end']}: the end must be after the start.");
        $orderedSessions = collect($data['sessions'])->sortBy('start')->values();
        foreach ($orderedSessions as $index => $session) {
            $previous = $orderedSessions[$index - 1] ?? null;
            if ($previous && $session['start'] < $previous['end']) {
                abort(422, "Session {$session['start']}–{$session['end']} overlaps {$previous['start']}–{$previous['end']}.");
            }
        }
        $data['sessions'] = $orderedSessions->all();
        $exam = Exam::findOrFail($id);
        $classes = SchoolClass::whereIn('id', $data['class_ids'])->where('shift_id', $data['shift_id'])->get();
        abort_if($classes->isEmpty(), 422, 'Choose the classes that sit this exam.');
        abort_unless($classes->count() === count(array_unique($data['class_ids'])), 422, 'Every selected class must belong to the selected shift.');
        $old = ExamSchedule::where('exam_id', $exam->id)->whereIn('class_id', $classes->pluck('id'));
        abort_if(DB::table('exam_attendance')->whereIn('exam_schedule_id', (clone $old)->select('id'))->exists(), 422,
            'Exam attendance is already recorded for these papers; the schedule cannot be generated again.');

        // subjects of every class: its teacher classes, else its class subjects, else all active subjects
        $all = Subject::where('status', 'active')->pluck('id')->all();
        $subjectsOf = $classes->mapWithKeys(function ($c) use ($all, $exam) {
            $ids = TeacherClass::where('class_id', $c->id)->where('academic_year_id', $exam->academic_year_id)->where('status', 'active')->pluck('subject_id')->unique()->values()->all();
            if (! $ids) $ids = ClassSubject::where('class_id', $c->id)->where('academic_year_id', $exam->academic_year_id)->pluck('subject_id')->unique()->values()->all();
            return [$c->id => $ids ?: $all];
        });

        // groups that sit the same paper at the same time (a grade), or every class on its own
        $groups = ($data['same_time_per_grade'] ?? true) ? $classes->groupBy('level_id')->values() : $classes->map(fn ($c) => collect([$c]));
        $shuffle = $data['shuffle'] ?? true;
        $plan = $groups->map(function (Collection $group) use ($subjectsOf, $shuffle) {
            $subjects = $group->flatMap(fn ($c) => $subjectsOf[$c->id])->unique()->values();
            return ['classes' => $group, 'subjects' => $shuffle ? $subjects->shuffle()->values() : $subjects];
        });
        $needed = (int) ($plan->max(fn ($g) => $g['subjects']->count()) ?? 0);
        abort_if($needed < 1, 422, 'No active subjects are available for the selected classes. Assign subjects before generating the exam schedule.');

        // exam slots: allowed week days × sessions, from the start date
        $slots = [];
        $day = Carbon::parse($data['start_date'] ?? $exam->start_date);
        $days = array_map('strtolower', $data['days']);
        for ($guard = 0; count($slots) < $needed && $guard < 400; $guard++, $day->addDay()) {
            if (! in_array(strtolower($day->format('l')), $days, true)) continue;
            foreach ($data['sessions'] as $s) $slots[] = ['date' => $day->toDateString(), 'start' => $s['start'], 'end' => $s['end']];
        }
        $slots = array_slice($slots, 0, $needed);
        abort_if(count($slots) < $needed, 422, 'Not enough exam days. Add week days or sessions.');

        $created = 0;
        $result = DB::transaction(function () use ($old, $plan, $slots, $exam, $subjectsOf, &$created) {
            ExamSchedule::whereIn('id', (clone $old)->pluck('id'))->delete();
            foreach ($plan as $group) {
                foreach ($group['subjects'] as $i => $subjectId) {
                    $slot = $slots[$i];
                    foreach ($group['classes'] as $class) {
                        // a grade shares one timetable; each class sits only its own subjects
                        if (! in_array($subjectId, $subjectsOf[$class->id], true)) continue;
                        ExamSchedule::create([
                            'exam_id' => $exam->id, 'class_id' => $class->id, 'subject_id' => $subjectId, 'exam_date' => $slot['date'],
                            'start_time' => $slot['start'], 'end_time' => $slot['end'], 'status' => 'scheduled',
                        ]);
                        $created++;
                    }
                }
            }
            $last = end($slots)['date'];
            $first = $slots[0]['date'];
            $exam->update(['start_date' => min($exam->start_date->toDateString(), $first), 'end_date' => max($exam->end_date->toDateString(), $last)]);
            return ['first' => $first, 'last' => $last];
        });
        $this->logActivity("Exam schedule generated for {$exam->name}", $exam, ['papers' => $created], 'updated');
        return $this->successResponse(['papers' => $created, 'from' => $result['first'], 'to' => $result['last']],
            "{$created} papers scheduled from " . Carbon::parse($result['first'])->format('M d') . ' to ' . Carbon::parse($result['last'])->format('M d') . ' without clashes');
    }

    /**
     * POST /school/exams/{id}/seating  { room_ids[], class_ids? }
     * Every active student gets a room and seat. Classes are always interleaved so neighbours come from different classes where possible.
     */
    public function seating(Request $request, $id)
    {
        $this->guard($request, 'create exam seating');
        $data = $request->validate([
            'room_ids' => 'required|array|min:1', 'room_ids.*' => 'integer',
            'class_ids' => 'nullable|array', 'class_ids.*' => 'integer',
        ]);
        $exam = Exam::findOrFail($id);
        $classIds = $data['class_ids'] ?? ExamSchedule::where('exam_id', $exam->id)->distinct()->pluck('class_id')->all();
        abort_if(! $classIds, 422, 'Generate or add the exam schedule first, or choose the classes.');
        $rooms = Room::whereIn('id', $data['room_ids'])->where('status', 'available')->get()->sortBy(fn ($r) => array_search($r->id, $data['room_ids']))->values();
        abort_if($rooms->isEmpty(), 422, 'Choose available rooms.');

        $byClass = StudentEnrollment::with('student:id,first_name,last_name,status')->whereIn('class_id', $classIds)
            ->where('academic_year_id', $exam->academic_year_id)->whereIn('status', ['active', 'promoted'])->get()
            ->filter(fn ($e) => $e->student?->status === 'active')
            ->sortBy(fn ($e) => $e->student->first_name . ' ' . $e->student->last_name)
            ->groupBy('class_id')->map(fn ($list) => $list->values());
        $students = collect();
        // Always take one student from each class in turn. There is intentionally
        // no class-by-class mode because exam halls must contain mixed classes.
        for ($i = 0; $i < $byClass->max(fn ($list) => $list->count()); $i++) {
            foreach ($byClass as $list) {
                if (isset($list[$i])) $students->push($list[$i]);
            }
        }
        $capacity = $rooms->sum('capacity');
        abort_if($students->count() > $capacity, 422, "{$students->count()} students but the rooms chosen seat {$capacity}. Add rooms.");

        $summary = DB::transaction(function () use ($exam, $students, $rooms) {
            ExamSeat::where('exam_id', $exam->id)->delete();
            $queue = $students->values();
            $at = 0;
            $summary = [];
            foreach ($rooms as $room) {
                $take = $queue->slice($at, (int) $room->capacity)->values();
                foreach ($take as $seat => $enrollment) {
                    ExamSeat::create(['exam_id' => $exam->id, 'student_id' => $enrollment->student_id, 'class_id' => $enrollment->class_id, 'room_id' => $room->id, 'seat_no' => $seat + 1]);
                }
                if ($take->count()) $summary[] = ['room' => $room->name, 'students' => $take->count()];
                $at += $take->count();
                if ($at >= $queue->count()) break;
            }
            return $summary;
        });
        $this->logActivity("Seating made for {$exam->name}", $exam, ['students' => $students->count(), 'rooms' => count($summary)], 'updated');
        return $this->successResponse($summary, "{$students->count()} students seated in " . count($summary) . ' rooms');
    }
}
