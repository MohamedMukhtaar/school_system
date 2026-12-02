<?php

namespace Database\Seeders;

use App\Models\Exam;
use App\Models\AcademicYear;
use App\Models\Branch;
use App\Models\Level;
use App\Models\OnlineExam;
use App\Models\OnlineExamAnswer;
use App\Models\OnlineExamAttempt;
use App\Models\OnlineExamQuestion;
use App\Models\Result;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use App\Models\TeacherClass;
use App\Models\Staff;
use App\Models\Term;
use App\Models\User;
use App\Models\Responsible;
use App\Models\Room;
use App\Models\Shift;
use App\Support\CurrentBranch;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

/**
 * Safe, repeatable data for checking the Online Exam workflow.
 *
 * This seeder never truncates, deletes or changes existing school records.
 * It uses one existing active class/subject/teacher assignment and creates one
 * identifiable demo paper only when it does not already exist.  A second
 * enrolled student receives a completed attempt so both manager and student
 * result views have meaningful data to display.
 *
 * Run deliberately: php artisan db:seed --class=OnlineExamDemoSeeder
 */
class OnlineExamDemoSeeder extends Seeder
{
    public function run(): void
    {
        $assignment = $this->existingAssignment();
        // Re-enter our own small demo context on later runs so every optional
        // demo account/result is added idempotently as the seeder evolves.
        if (! $assignment || $assignment->schoolClass?->code === 'ONLINE-DEMO-A') {
            $assignment = $this->createMinimalDemoContext();
        }

        if (! $assignment || ! $assignment->schoolClass?->branch || ! $assignment->academicYear || ! $assignment->subject || ! $assignment->staff) {
            $this->command?->warn('Online exam demo data could not be prepared.');
            return;
        }

        app(CurrentBranch::class)->within($assignment->schoolClass->branch, function () use ($assignment) {
            $this->seedForAssignment($assignment);
        });
    }

    private function existingAssignment(): ?TeacherClass
    {
        return TeacherClass::withoutBranchScope()
            ->with(['schoolClass.branch', 'academicYear.terms', 'subject', 'staff'])
            ->where('status', 'active')
            ->whereHas('schoolClass.studentEnrollments', fn ($query) => $query->where('status', 'active'))
            ->orderBy('id')->first();
    }

    /** Create a tiny self-contained context only if the database has no usable class assignment yet. */
    private function createMinimalDemoContext(): ?TeacherClass
    {
        $branch = Branch::query()->orderBy('id')->first()
            ?? Branch::create(['name' => 'Main Branch', 'code' => 'MAIN', 'status' => 'active']);

        return app(CurrentBranch::class)->within($branch, function () use ($branch) {
            $year = AcademicYear::query()->where('is_current', true)->first();
            if (! $year) {
                $year = AcademicYear::query()->firstOrCreate(
                    ['name' => 'Online Demo Year'],
                    ['branch_id' => $branch->id, 'start_date' => now()->startOfYear()->toDateString(), 'end_date' => now()->endOfYear()->toDateString(), 'is_current' => true],
                );
            }
            $term = Term::query()->where('academic_year_id', $year->id)->where('is_current', true)->first()
                ?? Term::query()->firstOrCreate(
                    ['academic_year_id' => $year->id, 'name' => 'Online Demo Term'],
                    ['start_date' => now()->startOfMonth()->toDateString(), 'end_date' => now()->addMonths(3)->endOfMonth()->toDateString(), 'is_current' => ! Term::query()->where('academic_year_id', $year->id)->where('is_current', true)->exists()],
                );
            $level = Level::query()->firstOrCreate(['name' => 'Online Demo Level'], ['code' => 'ONLINE-DEMO', 'order_no' => 1]);
            $room = Room::query()->firstOrCreate(['name' => 'Online Demo Room'], ['type' => 'classroom', 'capacity' => 30, 'status' => 'available']);
            $shift = Shift::query()->firstOrCreate(['name' => 'Online Demo Shift'], ['start_time' => '08:00', 'end_time' => '12:00', 'status' => 'active']);
            $class = \App\Models\SchoolClass::query()->firstOrCreate(
                ['name' => 'Online Demo Class A'],
                ['level_id' => $level->id, 'room_id' => $room->id, 'shift_id' => $shift->id, 'code' => 'ONLINE-DEMO-A', 'order_no' => 1, 'status' => 'active'],
            );
            $subject = Subject::query()->firstOrCreate(
                ['code' => 'ONLINE-MATH'],
                ['name' => 'Online Mathematics', 'type' => 'theory', 'status' => 'active', 'weekly_periods' => 3],
            );

            $teacherRole = Role::firstOrCreate(['name' => 'teacher', 'guard_name' => 'web']);
            $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'web']);
            $teacherUser = User::withTrashed()->firstOrCreate(
                ['username' => 'online-demo-teacher'],
                ['branch_id' => $branch->id, 'name' => 'Online Demo Teacher', 'email' => 'online-demo-teacher@almasal.school', 'password' => Hash::make('Demo@1234'), 'user_type' => 'user', 'phone' => '610009991', 'status' => 'active'],
            );
            if ($teacherUser->trashed()) $teacherUser->restore();
            $teacherUser->assignRole($teacherRole);
            $teacherUser->branches()->syncWithoutDetaching([$branch->id => ['role_id' => $teacherRole->id, 'is_primary' => true, 'joined_at' => now()->toDateString()]]);
            $teacher = Staff::query()->firstOrCreate(
                ['staff_no' => 'ONLINE-DEMO-TEACHER'],
                ['user_id' => $teacherUser->id, 'staff_type' => 'teacher', 'first_name' => 'Online', 'last_name' => 'Teacher', 'gender' => 'female', 'phone' => '610009991', 'email' => 'online-demo-teacher@almasal.school', 'joining_date' => now()->toDateString(), 'status' => 'active'],
            );
            if (! $teacher->user_id) $teacher->update(['user_id' => $teacherUser->id]);

            $parent = Responsible::query()->firstOrCreate(['phone1' => '610009992'], ['name' => 'Online Demo Parent', 'state' => 'active']);
            $studentUser = User::withTrashed()->firstOrCreate(
                ['username' => 'online-demo-student'],
                ['branch_id' => $branch->id, 'name' => 'Online Demo Student', 'email' => 'online-demo-student@almasal.school', 'password' => Hash::make('Demo@1234'), 'user_type' => 'user', 'phone' => '610009993', 'status' => 'active'],
            );
            if ($studentUser->trashed()) $studentUser->restore();
            $studentUser->assignRole($studentRole);
            $studentUser->branches()->syncWithoutDetaching([$branch->id => ['role_id' => $studentRole->id, 'is_primary' => true, 'joined_at' => now()->toDateString()]]);
            $student = Student::query()->firstOrCreate(
                ['admission_no' => 'ONLINE-DEMO-001'],
                ['user_id' => $studentUser->id, 'responsible_id' => $parent->id, 'first_name' => 'Online', 'last_name' => 'Student', 'gender' => 'female', 'dob' => now()->subYears(12)->toDateString(), 'phone' => '610009993', 'admission_date' => now()->toDateString(), 'status' => 'active'],
            );
            if (! $student->user_id) $student->update(['user_id' => $studentUser->id]);
            StudentEnrollment::query()->firstOrCreate(
                ['student_id' => $student->id, 'academic_year_id' => $year->id],
                ['class_id' => $class->id, 'roll_no' => '1', 'enrolled_date' => now()->toDateString(), 'status' => 'active'],
            );
            $resultStudentUser = User::withTrashed()->firstOrCreate(
                ['username' => 'online-demo-result'],
                ['branch_id' => $branch->id, 'name' => 'Online Demo Result Student', 'email' => 'online-demo-result@almasal.school', 'password' => Hash::make('Demo@1234'), 'user_type' => 'user', 'phone' => '610009994', 'status' => 'active'],
            );
            if ($resultStudentUser->trashed()) $resultStudentUser->restore();
            $resultStudentUser->assignRole($studentRole);
            $resultStudentUser->branches()->syncWithoutDetaching([$branch->id => ['role_id' => $studentRole->id, 'is_primary' => true, 'joined_at' => now()->toDateString()]]);
            $resultStudent = Student::query()->firstOrCreate(
                ['admission_no' => 'ONLINE-DEMO-002'],
                ['user_id' => $resultStudentUser->id, 'responsible_id' => $parent->id, 'first_name' => 'Demo', 'last_name' => 'Result Student', 'gender' => 'male', 'dob' => now()->subYears(12)->toDateString(), 'phone' => '610009994', 'admission_date' => now()->toDateString(), 'status' => 'active'],
            );
            if (! $resultStudent->user_id) $resultStudent->update(['user_id' => $resultStudentUser->id]);
            StudentEnrollment::query()->firstOrCreate(
                ['student_id' => $resultStudent->id, 'academic_year_id' => $year->id],
                ['class_id' => $class->id, 'roll_no' => '2', 'enrolled_date' => now()->toDateString(), 'status' => 'active'],
            );

            return TeacherClass::query()->firstOrCreate(
                ['staff_id' => $teacher->id, 'class_id' => $class->id, 'subject_id' => $subject->id, 'academic_year_id' => $year->id],
                ['weekly_periods' => 3, 'status' => 'active'],
            )->load(['schoolClass.branch', 'academicYear.terms', 'subject', 'staff']);
        });
    }

    private function seedForAssignment(TeacherClass $assignment): void
    {
        $year = $assignment->academicYear;
        $term = $year->terms()->orderBy('start_date')->first();
        $branch = $assignment->schoolClass->branch;
        $exam = Exam::query()->firstOrCreate(
            ['academic_year_id' => $year->id, 'name' => 'Online Exam Demo'],
            [
                'branch_id' => $branch->id,
                'term_id' => $term?->id,
                'type' => 'quiz',
                'start_date' => now()->toDateString(),
                'end_date' => now()->addDays(7)->toDateString(),
                'status' => 'ongoing',
                'description' => 'Safe sample examination for the Online Exam module.',
            ],
        );

        $paper = OnlineExam::query()->firstOrCreate(
            [
                'exam_id' => $exam->id,
                'class_id' => $assignment->class_id,
                'subject_id' => $assignment->subject_id,
            ],
            [
                'branch_id' => $branch->id,
                'staff_id' => $assignment->staff_id,
                'title' => "{$assignment->subject->name} Online Practice",
                'instructions' => 'This is safe demo data. Choose one answer for every question, save if needed, then submit before the time runs out.',
                'opens_at' => now()->subHour(),
                'closes_at' => now()->addDays(7),
                'duration_minutes' => 30,
                'total_marks' => 10,
                'pass_marks' => 5,
                'status' => 'published',
                'show_result' => true,
            ],
        );

        $questions = [
            ['What is 2 + 2?', ['2', '3', '4', '5'], '4', 2],
            ['The statement “A triangle has three sides” is true.', ['True', 'False'], 'True', 2],
            ['Which answer is an even number?', ['7', '9', '12', '15'], '12', 2],
            ['Somalia is in Africa.', ['True', 'False'], 'True', 2],
            ['Which number comes after 19?', ['18', '20', '21', '22'], '20', 2],
        ];
        foreach ($questions as $index => [$text, $options, $correct, $marks]) {
            OnlineExamQuestion::query()->firstOrCreate(
                ['online_exam_id' => $paper->id, 'sort_order' => $index + 1],
                [
                    'question' => $text,
                    'type' => count($options) === 2 && in_array('True', $options, true) ? 'true_false' : 'multiple_choice',
                    'options' => $options,
                    'correct_answer' => $correct,
                    'marks' => $marks,
                ],
            );
        }
        // This is sample-only data: keep a generous active time window so the
        // live demo student can always be used to test selecting answers.
        $paper->update([
            'total_marks' => $paper->questions()->sum('marks') ?: 10,
            'pass_marks' => 5,
            'duration_minutes' => 120,
            'opens_at' => now()->subHour(),
            'closes_at' => now()->addDays(7),
            'status' => 'published',
        ]);

        $students = Student::query()->whereHas('studentEnrollments', function ($query) use ($assignment) {
            $query->where('class_id', $assignment->class_id)
                ->where('academic_year_id', $assignment->academic_year_id)
                ->where('status', 'active');
        })->orderBy('id')->take(2)->get();

        // Keep the first student free to test starting/submitting the live demo paper.
        // The optional second student receives a completed example result.
        if ($students->count() > 1) {
            $this->seedCompletedAttempt($paper, $exam, $assignment, $students[1]);
        }
        $liveStudent = $students->firstWhere('admission_no', 'ONLINE-DEMO-001');
        if ($liveStudent) {
            // Reset only the named demo attempt, never a real student attempt.
            // This makes repeated manual UI tests possible without deleting it.
            OnlineExamAttempt::query()
                ->where('online_exam_id', $paper->id)
                ->where('student_id', $liveStudent->id)
                ->whereIn('status', ['in_progress', 'expired'])
                ->update(['status' => 'in_progress', 'started_at' => now(), 'submitted_at' => null]);
        }

        $this->command?->info("Online Exam demo ready: {$paper->title} ({$assignment->schoolClass->name} · {$assignment->subject->name}).");
        if ($students->isNotEmpty()) {
            $this->command?->line("Student available for a live attempt: {$students[0]->full_name} ({$students[0]->admission_no}).");
        }
        $attemptCount = OnlineExamAttempt::query()->where('online_exam_id', $paper->id)->count();
        $submittedCount = OnlineExamAttempt::query()->where('online_exam_id', $paper->id)->where('status', 'submitted')->count();
        $this->command?->info("Verified: {$paper->questions()->count()} questions, {$attemptCount} attempt(s), {$submittedCount} submitted result(s).");
    }

    private function seedCompletedAttempt(OnlineExam $paper, Exam $exam, TeacherClass $assignment, Student $student): void
    {
        $attempt = OnlineExamAttempt::query()->firstOrCreate(
            ['online_exam_id' => $paper->id, 'student_id' => $student->id],
            [
                'status' => 'submitted',
                'started_at' => now()->subDays(1)->subMinutes(18),
                'submitted_at' => now()->subDays(1),
                'score' => 8,
                'total_marks' => 10,
                'percentage' => 80,
            ],
        );
        if (! $attempt->wasRecentlyCreated) return;

        $questions = $paper->questions()->orderBy('sort_order')->get();
        foreach ($questions as $index => $question) {
            // Four correct answers and one deliberate incorrect answer show a realistic partial score.
            $answer = $index === 3 ? ($question->options[1] ?? '') : $question->correct_answer;
            $correct = $answer === $question->correct_answer;
            OnlineExamAnswer::query()->create([
                'online_exam_attempt_id' => $attempt->id,
                'online_exam_question_id' => $question->id,
                'answer' => $answer,
                'is_correct' => $correct,
                'marks_awarded' => $correct ? $question->marks : 0,
            ]);
        }
        $score = (float) $attempt->answers()->sum('marks_awarded');
        $total = (float) $questions->sum('marks');
        $result = Result::query()->firstOrCreate(
            ['exam_id' => $exam->id, 'student_id' => $student->id, 'subject_id' => $assignment->subject_id],
            [
                'class_id' => $assignment->class_id,
                'academic_year_id' => $assignment->academic_year_id,
                'term_id' => $exam->term_id,
                'marks_obtained' => $score,
                'max_marks' => $total,
                'remarks' => "Online exam: {$paper->title} (demo result)",
                'entered_by' => $assignment->staff?->user_id,
            ],
        );
        $attempt->update([
            'score' => $score,
            'total_marks' => $total,
            'percentage' => $total > 0 ? round($score * 100 / $total, 2) : 0,
            'result_id' => $result->id,
        ]);
    }
}
