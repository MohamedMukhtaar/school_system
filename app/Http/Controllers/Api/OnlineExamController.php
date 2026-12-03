<?php

namespace App\Http\Controllers\Api;

use App\Models\Exam;
use App\Models\OnlineExam;
use App\Models\OnlineExamAnswer;
use App\Models\OnlineExamAttempt;
use App\Models\OnlineExamQuestion;
use App\Models\Result;
use App\Models\Staff;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\TeacherClass;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Online examination workflow.
 *
 * Teachers make objective-question papers only for their own class/subject
 * assignment. A student can see one paper only when enrolled in that paper's
 * class. Submitted marks are written to the normal results table so report
 * cards, rankings and marks entry all retain a single source of truth.
 */
class OnlineExamController extends BaseController
{
    public function manage(Request $request)
    {
        $staff = $this->manager($request);
        $papers = OnlineExam::query()
            ->with(['exam:id,name,academic_year_id,term_id,status', 'schoolClass:id,name', 'subject:id,name', 'staff:id,first_name,last_name', 'questions:id,online_exam_id,marks', 'attempts:id,online_exam_id,status'])
            ->when($staff, fn ($query) => $query->where('staff_id', $staff->id))
            ->latest('id')->get()
            ->map(fn (OnlineExam $paper) => $this->managerPaper($paper));

        $assignments = TeacherClass::query()
            ->with(['schoolClass:id,name', 'subject:id,name', 'staff:id,first_name,last_name'])
            ->where('status', 'active')
            ->when($staff, fn ($query) => $query->where('staff_id', $staff->id))
            ->orderBy('id')->get()
            ->map(fn (TeacherClass $assignment) => [
                'id' => $assignment->id,
                'staff_id' => $assignment->staff_id,
                'teacher' => $assignment->staff?->full_name,
                'class_id' => $assignment->class_id,
                'class' => $assignment->schoolClass?->name,
                'subject_id' => $assignment->subject_id,
                'subject' => $assignment->subject?->name,
                'academic_year_id' => $assignment->academic_year_id,
            ]);

        $examQuery = Exam::query()->whereNotIn('status', ['cancelled']);
        if ($staff) {
            $yearIds = $assignments->pluck('academic_year_id')->unique()->values();
            $examQuery->whereIn('academic_year_id', $yearIds);
        }

        return $this->successResponse([
            'papers' => $papers,
            'assignments' => $assignments,
            'exams' => $examQuery->orderByDesc('start_date')->get(['id', 'name', 'academic_year_id', 'term_id', 'status', 'start_date', 'end_date'])
                ->map(fn (Exam $exam) => ['id' => $exam->id, 'name' => $exam->name, 'academic_year_id' => $exam->academic_year_id, 'status' => $exam->status, 'start_date' => optional($exam->start_date)->format('Y-m-d'), 'end_date' => optional($exam->end_date)->format('Y-m-d')]),
            'is_teacher' => (bool) $staff,
        ]);
    }

    public function store(Request $request)
    {
        $staff = $this->manager($request);
        $data = $this->validatePaper($request);
        $this->validateWindow($data);
        $exam = Exam::query()->findOrFail($data['exam_id']);
        abort_if($exam->status === 'cancelled', 422, 'A cancelled examination cannot receive an online paper.');
        $assignment = $this->assignment((int) $data['teacher_class_id'], $exam, $staff);

        abort_if(OnlineExam::query()->where('exam_id', $exam->id)->where('class_id', $assignment->class_id)->where('subject_id', $assignment->subject_id)->exists(), 422,
            'This examination already has an online paper for the selected class and subject.');

        $paper = OnlineExam::create([
            'exam_id' => $exam->id,
            'class_id' => $assignment->class_id,
            'subject_id' => $assignment->subject_id,
            'staff_id' => $assignment->staff_id,
            'title' => trim($data['title']),
            'instructions' => filled($data['instructions'] ?? null) ? trim($data['instructions']) : null,
            'opens_at' => $data['opens_at'] ?? null,
            'closes_at' => $data['closes_at'] ?? null,
            'duration_minutes' => $data['duration_minutes'],
            'pass_marks' => $data['pass_marks'] ?? 0,
            'show_result' => $request->boolean('show_result', true),
            'created_by' => $request->user()->id,
        ]);
        $paper->load(['exam:id,name,academic_year_id,term_id,status', 'schoolClass:id,name', 'subject:id,name', 'staff:id,first_name,last_name', 'questions', 'attempts']);
        $this->logActivity("Online exam created: {$paper->title}", $paper, ['exam_id' => $exam->id], 'created');
        return $this->createdResponse($this->managerPaper($paper), 'Online exam draft created. Add questions, then publish it.');
    }

    public function updatePaper(Request $request, int $id)
    {
        $staff = $this->manager($request);
        $paper = $this->managedPaper($id, $staff);
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:180'],
            'instructions' => ['nullable', 'string', 'max:5000'],
            'opens_at' => ['nullable', 'date'],
            'closes_at' => ['nullable', 'date'],
            'duration_minutes' => ['sometimes', 'integer', 'min:1', 'max:600'],
            'pass_marks' => ['sometimes', 'numeric', 'min:0'],
            'show_result' => ['sometimes', 'boolean'],
        ]);
        $this->validateWindow($data, $paper);
        if (array_key_exists('pass_marks', $data)) {
            abort_if((float) $data['pass_marks'] > (float) $paper->total_marks, 422, 'Pass marks cannot be greater than the paper total marks.');
        }
        $paper->fill($data)->save();
        $paper->load(['exam:id,name,academic_year_id,term_id,status', 'schoolClass:id,name', 'subject:id,name', 'staff:id,first_name,last_name', 'questions', 'attempts']);
        return $this->successResponse($this->managerPaper($paper), 'Online exam updated');
    }

    public function addQuestion(Request $request, int $id)
    {
        $staff = $this->manager($request);
        $paper = $this->managedPaper($id, $staff);
        abort_if($paper->attempts()->exists(), 422, 'Questions cannot be changed after a student has started this paper.');
        abort_if($paper->status === 'closed', 422, 'A closed online exam cannot be changed.');

        $data = $request->validate([
            'question' => ['required', 'string', 'max:5000'],
            'type' => ['required', Rule::in(['multiple_choice', 'true_false'])],
            'options' => ['nullable', 'array', 'min:2', 'max:6'],
            'options.*' => ['required', 'string', 'max:500'],
            'correct_answer' => ['required', 'string', 'max:500'],
            'marks' => ['required', 'numeric', 'min:0.01', 'max:1000'],
        ]);
        $options = $data['type'] === 'true_false'
            ? ['True', 'False']
            : array_values(array_unique(array_map(fn ($option) => trim((string) $option), $data['options'] ?? [])));
        abort_if(count($options) < 2, 422, 'Add at least two different answer options.');
        $correct = $this->matchingOption($data['correct_answer'], $options);
        abort_unless($correct !== null, 422, 'Correct answer must be one of the answer options.');

        $question = $paper->questions()->create([
            'question' => trim($data['question']),
            'type' => $data['type'],
            'options' => $options,
            'correct_answer' => $correct,
            'marks' => $data['marks'],
            'sort_order' => (int) $paper->questions()->max('sort_order') + 1,
        ]);
        $this->refreshTotals($paper);
        return $this->createdResponse($this->questionData($question, true), 'Question added');
    }

    public function removeQuestion(Request $request, int $id, int $questionId)
    {
        $staff = $this->manager($request);
        $paper = $this->managedPaper($id, $staff);
        abort_if($paper->attempts()->exists(), 422, 'Questions cannot be changed after a student has started this paper.');
        $question = $paper->questions()->findOrFail($questionId);
        $question->delete();
        $this->refreshTotals($paper);
        return $this->noContentResponse('Question removed');
    }

    public function publish(Request $request, int $id)
    {
        $staff = $this->manager($request);
        $paper = $this->managedPaper($id, $staff);
        $this->refreshTotals($paper);
        abort_if($paper->questions()->count() === 0, 422, 'Add at least one question before publishing this online exam.');
        abort_if((float) $paper->pass_marks > (float) $paper->total_marks, 422, 'Pass marks cannot be greater than total marks.');
        abort_if($paper->closes_at && $paper->closes_at->isPast(), 422, 'The closing time is already past. Update it before publishing.');
        $paper->update(['status' => 'published']);
        return $this->successResponse($this->managerPaper($paper->fresh(['exam:id,name,academic_year_id,term_id,status', 'schoolClass:id,name', 'subject:id,name', 'staff:id,first_name,last_name', 'questions', 'attempts'])), 'Online exam published');
    }

    public function close(Request $request, int $id)
    {
        $staff = $this->manager($request);
        $paper = $this->managedPaper($id, $staff);
        $paper->update(['status' => 'closed']);
        return $this->successResponse($this->managerPaper($paper->fresh(['exam:id,name,academic_year_id,term_id,status', 'schoolClass:id,name', 'subject:id,name', 'staff:id,first_name,last_name', 'questions', 'attempts'])), 'Online exam closed');
    }

    public function studentExams(Request $request)
    {
        $student = $this->student($request);
        $papers = $this->eligiblePapers($student);
        $attempts = OnlineExamAttempt::query()->where('student_id', $student->id)->whereIn('online_exam_id', $papers->pluck('id'))->get()->keyBy('online_exam_id');
        return $this->successResponse($papers->map(fn (OnlineExam $paper) => $this->studentPaper($paper, $attempts->get($paper->id))));
    }

    public function start(Request $request, int $id)
    {
        $student = $this->student($request);
        $paper = $this->eligiblePaper($id, $student);
        $this->ensurePaperCanStart($paper);
        $attempt = DB::transaction(function () use ($paper, $student) {
            $attempt = OnlineExamAttempt::query()->lockForUpdate()->firstOrCreate(
                ['online_exam_id' => $paper->id, 'student_id' => $student->id],
                ['status' => 'in_progress', 'started_at' => now(), 'total_marks' => $paper->total_marks],
            );
            abort_if($attempt->status === 'submitted', 422, 'You have already submitted this online exam.');
            $this->ensureAttemptLive($paper, $attempt);
            return $attempt;
        });
        $paper->load('questions');
        return $this->successResponse([
            'paper' => $this->studentPaper($paper, $attempt),
            'attempt' => $this->attemptData($attempt),
            'questions' => $paper->questions->sortBy('sort_order')->map(fn (OnlineExamQuestion $question) => $this->questionData($question)),
            'answers' => $attempt->answers()->get()->map(fn (OnlineExamAnswer $answer) => ['question_id' => $answer->online_exam_question_id, 'answer' => $answer->answer]),
        ], 'Online exam started');
    }

    public function saveAnswers(Request $request, int $id)
    {
        $student = $this->student($request);
        $paper = $this->eligiblePaper($id, $student);
        $data = $this->validateAnswers($request);
        $attempt = OnlineExamAttempt::query()->where('online_exam_id', $paper->id)->where('student_id', $student->id)->firstOrFail();
        $this->ensureAttemptLive($paper, $attempt);
        $this->saveAnswerRows($paper, $attempt, $data['answers']);
        return $this->successResponse(['saved' => count($data['answers'])], 'Answers saved');
    }

    public function submit(Request $request, int $id)
    {
        $student = $this->student($request);
        $paper = $this->eligiblePaper($id, $student);
        $data = $this->validateAnswers($request, false);

        $attempt = DB::transaction(function () use ($paper, $student, $data, $request) {
            $attempt = OnlineExamAttempt::query()->where('online_exam_id', $paper->id)->where('student_id', $student->id)->lockForUpdate()->firstOrFail();
            abort_if($attempt->status === 'submitted', 422, 'This online exam has already been submitted.');
            // A student is allowed to submit at the deadline. If the time has
            // expired, answers already saved on the server are graded; further
            // edits are not accepted through the Save Answers endpoint.
            $isLive = $this->availability($paper, $attempt) === 'available';
            if ($isLive) {
                $this->saveAnswerRows($paper, $attempt, $data['answers'] ?? []);
            }

            $questions = $paper->questions()->get();
            $answers = $attempt->answers()->get()->keyBy('online_exam_question_id');
            $score = 0.0;
            foreach ($questions as $question) {
                $answer = $answers->get($question->id);
                $correct = $answer && $this->normal($answer->answer) === $this->normal($question->correct_answer);
                $marks = $correct ? (float) $question->marks : 0.0;
                OnlineExamAnswer::updateOrCreate(
                    ['online_exam_attempt_id' => $attempt->id, 'online_exam_question_id' => $question->id],
                    ['answer' => $answer?->answer, 'is_correct' => $correct, 'marks_awarded' => $marks],
                );
                $score += $marks;
            }
            $total = (float) $questions->sum('marks');
            $percentage = $total > 0 ? round($score * 100 / $total, 2) : 0;

            $existing = Result::query()->where(['exam_id' => $paper->exam_id, 'student_id' => $student->id, 'subject_id' => $paper->subject_id])->first();
            abort_if($existing && ! str_starts_with((string) $existing->remarks, 'Online exam:'), 422,
                'Marks for this exam subject were entered manually, so this online attempt cannot overwrite them.');
            $result = $existing ?: new Result([
                'exam_id' => $paper->exam_id,
                'student_id' => $student->id,
                'subject_id' => $paper->subject_id,
            ]);
            $result->fill([
                'class_id' => $paper->class_id,
                'academic_year_id' => $paper->exam->academic_year_id,
                'term_id' => $paper->exam->term_id,
                'marks_obtained' => $score,
                'max_marks' => $total,
                'remarks' => "Online exam: {$paper->title}",
                'entered_by' => $paper->staff?->user_id ?: $paper->created_by ?: $request->user()->id,
            ]);
            $result->save();

            $attempt->update(['status' => 'submitted', 'submitted_at' => now(), 'score' => $score, 'total_marks' => $total, 'percentage' => $percentage, 'result_id' => $result->id]);
            return $attempt->fresh();
        });
        return $this->successResponse($this->attemptData($attempt, $paper), 'Online exam submitted. Your result is recorded.');
    }

    public function studentResults(Request $request)
    {
        $student = $this->student($request);
        abort_unless($request->user()->can('view own results'), 403, 'You do not have permission to view online results.');
        $attempts = OnlineExamAttempt::query()->where('student_id', $student->id)->where('status', 'submitted')
            ->whereHas('onlineExam', fn ($query) => $query->where('show_result', true))
            ->with(['onlineExam.exam:id,name', 'onlineExam.schoolClass:id,name', 'onlineExam.subject:id,name'])
            ->latest('submitted_at')->get();
        return $this->successResponse($attempts->map(fn (OnlineExamAttempt $attempt) => $this->attemptData($attempt, $attempt->onlineExam)));
    }

    private function manager(Request $request): ?Staff
    {
        $user = $request->user();
        abort_unless($user && $user->can('manage online exams'), 403, 'You need the "manage online exams" permission.');
        if (! $user->hasRole('teacher')) return null;
        $staff = Staff::query()->where('user_id', $user->id)->where('staff_type', 'teacher')->where('status', 'active')->first();
        abort_unless($staff, 422, 'Your teacher account is not linked to an active teacher record in this branch.');
        return $staff;
    }

    private function managedPaper(int $id, ?Staff $staff): OnlineExam
    {
        return OnlineExam::query()->when($staff, fn ($query) => $query->where('staff_id', $staff->id))->findOrFail($id);
    }

    private function assignment(int $id, Exam $exam, ?Staff $staff): TeacherClass
    {
        $assignment = TeacherClass::query()->where('id', $id)->where('academic_year_id', $exam->academic_year_id)->where('status', 'active')
            ->when($staff, fn ($query) => $query->where('staff_id', $staff->id))->first();
        abort_unless($assignment, 422, 'Choose an active teacher class assignment from the selected examination year.');
        return $assignment;
    }

    private function validatePaper(Request $request): array
    {
        return $request->validate([
            'exam_id' => ['required', 'integer', 'exists:exams,id'],
            'teacher_class_id' => ['required', 'integer', 'exists:teacher_classes,id'],
            'title' => ['required', 'string', 'max:180'],
            'instructions' => ['nullable', 'string', 'max:5000'],
            'opens_at' => ['nullable', 'date'],
            'closes_at' => ['nullable', 'date'],
            'duration_minutes' => ['required', 'integer', 'min:1', 'max:600'],
            'pass_marks' => ['nullable', 'numeric', 'min:0'],
            'show_result' => ['nullable', 'boolean'],
        ]);
    }

    private function refreshTotals(OnlineExam $paper): void
    {
        $total = (float) $paper->questions()->sum('marks');
        $paper->forceFill(['total_marks' => $total])->save();
        $paper->refresh();
    }

    /**
     * Laravel's `after:opens_at` rule only works when both fields are in the
     * same request.  Settings may be edited one field at a time, so compare
     * the submitted value with the stored paper as well.
     */
    private function validateWindow(array $data, ?OnlineExam $paper = null): void
    {
        $opensAt = array_key_exists('opens_at', $data) ? $data['opens_at'] : $paper?->opens_at;
        $closesAt = array_key_exists('closes_at', $data) ? $data['closes_at'] : $paper?->closes_at;

        if ($opensAt && $closesAt) {
            abort_if(\Illuminate\Support\Carbon::parse($closesAt)->lessThanOrEqualTo(\Illuminate\Support\Carbon::parse($opensAt)), 422, 'Closing time must be later than opening time.');
        }
    }

    private function matchingOption(string $answer, array $options): ?string
    {
        $normal = $this->normal($answer);
        foreach ($options as $option) if ($this->normal($option) === $normal) return $option;
        return null;
    }

    private function normal(?string $value): string
    {
        return mb_strtolower(trim((string) $value));
    }

    private function student(Request $request): Student
    {
        $user = $request->user();
        abort_unless($user && $user->hasRole('student') && $user->can('take online exams'), 403, 'Online exams are available only to student accounts.');
        $student = Student::query()->where('user_id', $user->id)->where('status', 'active')->first();
        abort_unless($student, 422, 'Your login is not linked to an active student record.');
        return $student;
    }

    private function eligiblePapers(Student $student)
    {
        return OnlineExam::query()->with(['exam:id,name,academic_year_id,term_id,status', 'schoolClass:id,name', 'subject:id,name', 'questions:id,online_exam_id,marks'])
            ->where('status', 'published')->whereHas('exam', fn ($query) => $query->where('status', '!=', 'cancelled'))
            ->orderBy('opens_at')->get()
            ->filter(function (OnlineExam $paper) use ($student) {
                return StudentEnrollment::query()->where('student_id', $student->id)->where('class_id', $paper->class_id)
                    ->where('academic_year_id', $paper->exam->academic_year_id)->whereIn('status', ['active', 'promoted'])->exists();
            })->values();
    }

    private function eligiblePaper(int $id, Student $student): OnlineExam
    {
        $paper = $this->eligiblePapers($student)->firstWhere('id', $id);
        abort_unless($paper, 404, 'Online exam not found for your current class.');
        return $paper;
    }

    private function availability(OnlineExam $paper, ?OnlineExamAttempt $attempt): string
    {
        if ($attempt?->status === 'submitted') return 'submitted';
        if ($paper->closes_at && $paper->closes_at->isPast()) return 'closed';
        if ($paper->opens_at && $paper->opens_at->isFuture()) return 'upcoming';
        if ($attempt?->started_at && $attempt->started_at->copy()->addMinutes($paper->duration_minutes)->isPast()) return 'expired';
        return 'available';
    }

    /** A paper must be inside its published window before an attempt is created. */
    private function ensurePaperCanStart(OnlineExam $paper): void
    {
        abort_if($paper->opens_at && $paper->opens_at->isFuture(), 422, 'This online exam is not open yet.');
        abort_if($paper->closes_at && $paper->closes_at->isPast(), 422, 'This online exam is closed.');
    }

    private function ensureAttemptLive(OnlineExam $paper, OnlineExamAttempt $attempt): void
    {
        $availability = $this->availability($paper, $attempt);
        if ($availability === 'expired') $attempt->update(['status' => 'expired']);
        if ($availability === 'available' && $attempt->status === 'expired') $attempt->update(['status' => 'in_progress']);
        abort_unless($availability === 'available', 422, match ($availability) {
            'upcoming' => 'This online exam is not open yet.',
            'closed' => 'This online exam is closed.',
            'expired' => 'Your time for this online exam has expired.',
            default => 'This online exam is not available.',
        });
    }

    private function validateAnswers(Request $request, bool $required = true): array
    {
        return $request->validate([
            'answers' => [$required ? 'required' : 'nullable', 'array'],
            'answers.*.question_id' => ['required', 'integer'],
            'answers.*.answer' => ['nullable', 'string', 'max:500'],
        ]);
    }

    private function saveAnswerRows(OnlineExam $paper, OnlineExamAttempt $attempt, array $answers): void
    {
        $questionIds = $paper->questions()->pluck('id')->map(fn ($id) => (int) $id)->all();
        foreach ($answers as $row) {
            $questionId = (int) $row['question_id'];
            abort_unless(in_array($questionId, $questionIds, true), 422, 'An answer belongs to a different online exam.');
            OnlineExamAnswer::updateOrCreate(
                ['online_exam_attempt_id' => $attempt->id, 'online_exam_question_id' => $questionId],
                ['answer' => filled($row['answer'] ?? null) ? trim((string) $row['answer']) : null],
            );
        }
    }

    private function managerPaper(OnlineExam $paper): array
    {
        return [
            'id' => (string) $paper->id,
            'exam_id' => $paper->exam_id,
            'exam' => $paper->exam?->name,
            'class' => $paper->schoolClass?->name,
            'subject' => $paper->subject?->name,
            'teacher' => $paper->staff?->full_name,
            'title' => $paper->title,
            'instructions' => $paper->instructions,
            'opens_at' => optional($paper->opens_at)->format('Y-m-d\\TH:i'),
            'closes_at' => optional($paper->closes_at)->format('Y-m-d\\TH:i'),
            'duration_minutes' => $paper->duration_minutes,
            'total_marks' => (float) $paper->total_marks,
            'pass_marks' => (float) $paper->pass_marks,
            'status' => $paper->status,
            'show_result' => $paper->show_result,
            'questions' => $paper->questions->sortBy('sort_order')->map(fn (OnlineExamQuestion $question) => $this->questionData($question, true))->values(),
            'attempts' => $paper->attempts->count(),
            'submitted_attempts' => $paper->attempts->where('status', 'submitted')->count(),
        ];
    }

    private function questionData(OnlineExamQuestion $question, bool $manager = false): array
    {
        return array_filter([
            'id' => (string) $question->id,
            'question' => $question->question,
            'type' => $question->type,
            'options' => array_values($question->options ?: []),
            'marks' => (float) $question->marks,
            'sort_order' => $question->sort_order,
            'correct_answer' => $manager ? $question->correct_answer : null,
        ], fn ($value) => $value !== null);
    }

    private function studentPaper(OnlineExam $paper, ?OnlineExamAttempt $attempt): array
    {
        return [
            'id' => (string) $paper->id,
            'title' => $paper->title,
            'exam' => $paper->exam?->name,
            'class' => $paper->schoolClass?->name,
            'subject' => $paper->subject?->name,
            'instructions' => $paper->instructions,
            // A timezone offset is essential here: JavaScript must calculate
            // the countdown from the same instant the server recorded.
            'opens_at' => $paper->opens_at?->toIso8601String(),
            'closes_at' => $paper->closes_at?->toIso8601String(),
            'duration_minutes' => $paper->duration_minutes,
            'total_marks' => (float) $paper->total_marks,
            'pass_marks' => (float) $paper->pass_marks,
            'question_count' => $paper->questions->count(),
            'availability' => $this->availability($paper, $attempt),
            'attempt' => $attempt ? $this->attemptData($attempt) : null,
        ];
    }

    private function attemptData(OnlineExamAttempt $attempt, ?OnlineExam $paper = null): array
    {
        $paper ??= $attempt->onlineExam;
        return [
            'id' => (string) $attempt->id,
            'status' => $attempt->status,
            // Do not send a timezone-less timestamp to the browser. A value
            // such as "2026-12-02 07:29" is interpreted in the browser's
            // local zone and can make a fresh attempt appear already expired.
            'started_at' => $attempt->started_at?->toIso8601String(),
            'submitted_at' => $attempt->submitted_at?->toIso8601String(),
            'score' => (float) $attempt->score,
            'total_marks' => (float) $attempt->total_marks,
            'percentage' => (float) $attempt->percentage,
            'passed' => $paper ? (float) $attempt->score >= (float) $paper->pass_marks : null,
            'title' => $paper?->title,
            'exam' => $paper?->exam?->name,
            'class' => $paper?->schoolClass?->name,
            'subject' => $paper?->subject?->name,
            'show_result' => $paper?->show_result,
        ];
    }
}
