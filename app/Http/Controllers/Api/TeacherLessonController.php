<?php

namespace App\Http\Controllers\Api;

use App\Models\AcademicYear;
use App\Models\LessonActivity;
use App\Models\Staff;
use App\Models\StaffSyllabus;
use App\Models\Syllabus;
use App\Models\TeacherClass;
use App\Models\Term;
use Illuminate\Http\Request;

/**
 * The private daily lesson register for Teacher Portal users.
 * A teacher may write only against their own active class/subject assignments.
 */
class TeacherLessonController extends BaseController
{
    public function index(Request $request)
    {
        [$staff, $year] = $this->context($request);
        $term = $this->currentTerm($year);
        $assignments = $this->assignments($staff, $year);
        $lessons = LessonActivity::query()
            ->where('staff_id', $staff->id)
            ->whereHas('syllabus', fn ($query) => $query->where('academic_year_id', $year->id))
            ->with(['syllabus.schoolClass:id,name', 'syllabus.subject:id,name', 'syllabus.term:id,name'])
            ->orderByDesc('activity_date')->orderByDesc('id')->get();

        return $this->successResponse([
            'teacher' => ['id' => $staff->id, 'name' => $staff->full_name],
            'academic_year' => ['id' => $year->id, 'name' => $year->name],
            'term' => $term ? ['id' => $term->id, 'name' => $term->name] : null,
            'assignments' => $assignments->map(fn (TeacherClass $assignment) => $this->assignmentData($assignment)),
            'lessons' => $lessons->map(fn (LessonActivity $lesson) => $this->lessonData($lesson)),
        ]);
    }

    public function store(Request $request)
    {
        [$staff, $year] = $this->context($request);
        $term = $this->currentTerm($year);
        abort_unless($term, 422, 'Configure a current term for the current academic year before recording a lesson.');
        $data = $this->validateLesson($request);
        $assignment = $this->assignment((int) $data['assignment_id'], $staff, $year);

        $syllabus = Syllabus::firstOrCreate(
            [
                'subject_id' => $assignment->subject_id,
                'class_id' => $assignment->class_id,
                'academic_year_id' => $year->id,
                'term_id' => $term->id,
            ],
            [
                'title' => "{$assignment->schoolClass->name} · {$assignment->subject->name}",
                'description' => 'Teacher lesson register',
                'created_by' => $request->user()->id,
                'status' => 'active',
            ],
        );
        StaffSyllabus::firstOrCreate(
            ['staff_id' => $staff->id, 'syllabus_id' => $syllabus->id],
            ['progress_percent' => 0, 'status' => 'active'],
        );
        $lesson = LessonActivity::create([
            'syllabus_id' => $syllabus->id,
            'staff_id' => $staff->id,
            'title' => $data['title'],
            'description' => $this->encodeNotes($data),
            'activity_date' => $data['activity_date'],
            'max_marks' => 100,
        ]);
        $lesson->load(['syllabus.schoolClass:id,name', 'syllabus.subject:id,name', 'syllabus.term:id,name']);
        $this->logActivity("Lesson recorded: {$lesson->title}", $lesson, ['assignment_id' => $assignment->id], 'created');
        return $this->createdResponse($this->lessonData($lesson), 'Lesson recorded');
    }

    public function update(Request $request, $id)
    {
        [$staff] = $this->context($request);
        $lesson = LessonActivity::query()->where('staff_id', $staff->id)->findOrFail($id);
        $data = $this->validateLesson($request, false);
        $notes = array_merge($this->decodeNotes($lesson->description), [
            'start_from' => $data['start_from'],
            'end_at' => $data['end_at'],
            'objectives' => $data['objectives'] ?? '',
            'homework' => $data['homework'] ?? '',
        ]);
        $old = $lesson->getOriginal();
        $lesson->update([
            'title' => $data['title'],
            'description' => $this->encodeNotes($notes),
            'activity_date' => $data['activity_date'],
        ]);
        $lesson->load(['syllabus.schoolClass:id,name', 'syllabus.subject:id,name', 'syllabus.term:id,name']);
        $this->logActivity("Lesson updated: {$lesson->title}", $lesson, ['old' => $old], 'updated');
        return $this->successResponse($this->lessonData($lesson), 'Lesson updated');
    }

    public function destroyLesson(Request $request, $id)
    {
        [$staff] = $this->context($request);
        $lesson = LessonActivity::query()->where('staff_id', $staff->id)->findOrFail($id);
        abort_if($lesson->activityResults()->exists(), 422, 'This lesson has student marks and cannot be deleted. Keep the lesson history instead.');
        $title = $lesson->title;
        $this->logActivity("Lesson removed: {$title}", $lesson, ['old' => $lesson->getAttributes()], 'deleted');
        $lesson->delete();
        return $this->noContentResponse('Lesson removed');
    }

    /** Teacher role plus an active staff record in the selected branch. */
    private function context(Request $request): array
    {
        $user = $request->user();
        abort_unless($user && $user->hasRole('teacher') && $user->can('view teacher portal'), 403, 'Lesson Setup is available only in the Teacher Portal.');
        $staff = Staff::query()->where('user_id', $user->id)->where('status', 'active')->first();
        abort_unless($staff, 422, 'Your teacher account is not linked to an active staff record in this branch.');
        $year = AcademicYear::query()->where('is_current', true)->first();
        abort_unless($year, 422, 'Configure a current academic year before recording a lesson.');
        return [$staff, $year];
    }

    private function currentTerm(AcademicYear $year): ?Term
    {
        return Term::query()->where('academic_year_id', $year->id)->where('is_current', true)->first();
    }

    private function assignments(Staff $staff, AcademicYear $year)
    {
        return TeacherClass::query()
            ->where('staff_id', $staff->id)->where('academic_year_id', $year->id)->where('status', 'active')
            ->with(['schoolClass:id,name', 'subject:id,name'])->orderBy('id')->get();
    }

    private function assignment(int $id, Staff $staff, AcademicYear $year): TeacherClass
    {
        return $this->assignments($staff, $year)->firstWhere('id', $id)
            ?? abort(422, 'Choose one of your active class and subject assignments.');
    }

    private function assignmentData(TeacherClass $assignment): array
    {
        return [
            'id' => $assignment->id,
            'class' => ['id' => $assignment->class_id, 'name' => $assignment->schoolClass?->name],
            'subject' => ['id' => $assignment->subject_id, 'name' => $assignment->subject?->name],
        ];
    }

    private function lessonData(LessonActivity $lesson): array
    {
        $notes = $this->decodeNotes($lesson->description);
        return [
            'id' => (string) $lesson->id,
            'title' => $lesson->title,
            'date' => $lesson->activity_date?->format('Y-m-d'),
            'class' => ['id' => $lesson->syllabus?->class_id, 'name' => $lesson->syllabus?->schoolClass?->name],
            'subject' => ['id' => $lesson->syllabus?->subject_id, 'name' => $lesson->syllabus?->subject?->name],
            'term' => $lesson->syllabus?->term?->name,
            'start_from' => $notes['start_from'] ?? '',
            'end_at' => $notes['end_at'] ?? '',
            'objectives' => $notes['objectives'] ?? '',
            'homework' => $notes['homework'] ?? '',
            'notes' => $notes['notes'] ?? '',
        ];
    }

    private function validateLesson(Request $request, bool $creating = true): array
    {
        $rules = [
            'title' => ['required', 'string', 'max:200'],
            'activity_date' => ['required', 'date'],
            'start_from' => ['required', 'string', 'max:300'],
            'end_at' => ['required', 'string', 'max:300'],
            'objectives' => ['nullable', 'string', 'max:3000'],
            'homework' => ['nullable', 'string', 'max:3000'],
        ];
        if ($creating) $rules['assignment_id'] = ['required', 'integer'];
        return $request->validate($rules);
    }

    /** Lesson-specific values are stored in description JSON until a future curriculum expansion needs dedicated columns. */
    private function encodeNotes(array $notes): string
    {
        return (string) json_encode([
            'format' => 'teacher_lesson_v1',
            'start_from' => trim((string) ($notes['start_from'] ?? '')),
            'end_at' => trim((string) ($notes['end_at'] ?? '')),
            'objectives' => trim((string) ($notes['objectives'] ?? '')),
            'homework' => trim((string) ($notes['homework'] ?? '')),
            'notes' => trim((string) ($notes['notes'] ?? '')),
        ], JSON_UNESCAPED_UNICODE);
    }

    private function decodeNotes(?string $description): array
    {
        $decoded = json_decode((string) $description, true);
        if (is_array($decoded) && ($decoded['format'] ?? '') === 'teacher_lesson_v1') return $decoded;
        return ['notes' => (string) $description];
    }
}
