<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Branch;
use App\Models\Exam;
use App\Models\Level;
use App\Models\Room;
use App\Models\SchoolClass;
use App\Models\Shift;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class ExamScheduleGenerationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function test_schedule_generation_uses_the_exam_year_and_creates_papers(): void
    {
        [$user, $branch, $exam, $class, $shift, $subject] = $this->scheduleContext();
        Sanctum::actingAs($user);

        $response = $this->withHeader('X-Branch-Id', (string) $branch->id)
            ->postJson("/api/v1/school/exams/{$exam->id}/generate-schedule", [
                'class_ids' => [$class->id],
                'shift_id' => $shift->id,
                'sessions' => [['start' => '08:00', 'end' => '10:00']],
                'days' => ['Monday'],
                'start_date' => '2026-11-02',
                'same_time_per_grade' => true,
            ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.papers', 1);
        $this->assertDatabaseHas('exam_schedules', [
            'exam_id' => $exam->id,
            'class_id' => $class->id,
            'subject_id' => $subject->id,
            'exam_date' => '2026-11-02',
        ]);
    }

    public function test_overlapping_sessions_return_a_validation_style_error_instead_of_a_server_error(): void
    {
        [$user, $branch, $exam, $class, $shift] = $this->scheduleContext();
        Sanctum::actingAs($user);

        $this->withHeader('X-Branch-Id', (string) $branch->id)
            ->postJson("/api/v1/school/exams/{$exam->id}/generate-schedule", [
                'class_ids' => [$class->id],
                'shift_id' => $shift->id,
                'sessions' => [
                    ['start' => '08:00', 'end' => '10:00'],
                    ['start' => '09:30', 'end' => '11:00'],
                ],
                'days' => ['Monday'],
                'start_date' => '2026-11-02',
            ])
            ->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    private function scheduleContext(): array
    {
        $branch = Branch::create(['name' => 'Exam Test Branch', 'code' => 'EXAM-TEST', 'status' => 'active']);
        $user = User::factory()->create(['branch_id' => $branch->id, 'status' => 'active', 'user_type' => 'admin']);
        Permission::findOrCreate('create exam schedules', 'web');
        $user->givePermissionTo('create exam schedules');

        $year = AcademicYear::create([
            'branch_id' => $branch->id,
            'name' => '2026/2027',
            'start_date' => '2026-09-01',
            'end_date' => '2027-06-30',
            'is_current' => true,
        ]);
        $shift = Shift::create(['branch_id' => $branch->id, 'name' => 'Morning', 'start_time' => '08:00', 'end_time' => '13:00', 'status' => 'active']);
        $level = Level::create(['branch_id' => $branch->id, 'name' => 'Grade 6', 'order_no' => 6]);
        $room = Room::create(['branch_id' => $branch->id, 'name' => 'Room 6A', 'capacity' => 30, 'status' => 'available']);
        $class = SchoolClass::create([
            'branch_id' => $branch->id,
            'level_id' => $level->id,
            'room_id' => $room->id,
            'shift_id' => $shift->id,
            'name' => 'Grade 6A',
            'status' => 'active',
        ]);
        $subject = Subject::create(['branch_id' => $branch->id, 'code' => 'MATH-6', 'name' => 'Mathematics', 'status' => 'active']);
        $exam = Exam::create([
            'branch_id' => $branch->id,
            'academic_year_id' => $year->id,
            'name' => 'First Term Exam',
            'type' => 'midterm',
            'start_date' => '2026-11-02',
            'end_date' => '2026-11-07',
            'status' => 'scheduled',
        ]);

        return [$user, $branch, $exam, $class, $shift, $subject];
    }
}
