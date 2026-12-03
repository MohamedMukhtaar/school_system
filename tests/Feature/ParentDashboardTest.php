<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Account;
use App\Models\Branch;
use App\Models\Charge;
use App\Models\Exam;
use App\Models\FeeType;
use App\Models\Level;
use App\Models\Notice;
use App\Models\Receipt;
use App\Models\Responsible;
use App\Models\Result;
use App\Models\Room;
use App\Models\SchoolClass;
use App\Models\Shift;
use App\Models\Student;
use App\Models\StudentAttendance;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class ParentDashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function test_parent_receives_only_their_own_family_dashboard_data(): void
    {
        $branch = Branch::create(['name' => 'Main Branch', 'code' => 'MAIN-P', 'status' => 'active']);
        $parentRole = Role::firstOrCreate(['name' => 'parent', 'guard_name' => 'web']);

        $parentUser = User::factory()->create(['branch_id' => $branch->id, 'status' => 'active', 'user_type' => 'user']);
        $parentUser->assignRole($parentRole);

        $otherUser = User::factory()->create(['branch_id' => $branch->id, 'status' => 'active', 'user_type' => 'user']);
        $otherUser->assignRole($parentRole);

        $responsible = Responsible::create([
            'branch_id' => $branch->id,
            'user_id' => $parentUser->id,
            'name' => 'Amina Hassan',
            'phone1' => '0615000001',
            'state' => 'active',
        ]);
        $otherResponsible = Responsible::create([
            'branch_id' => $branch->id,
            'user_id' => $otherUser->id,
            'name' => 'Other Guardian',
            'phone1' => '0615000002',
            'state' => 'active',
        ]);

        $year = AcademicYear::create([
            'branch_id' => $branch->id,
            'name' => '2026-2027',
            'start_date' => '2026-09-01',
            'end_date' => '2027-06-30',
            'is_current' => true,
        ]);
        $level = Level::create(['branch_id' => $branch->id, 'name' => 'Form 1', 'order_no' => 1]);
        $shift = Shift::create(['branch_id' => $branch->id, 'name' => 'Morning', 'start_time' => '07:30', 'end_time' => '12:30', 'status' => 'active']);
        $room = Room::create(['branch_id' => $branch->id, 'name' => 'Room 101', 'capacity' => 30, 'status' => 'available']);
        $class = SchoolClass::create([
            'branch_id' => $branch->id,
            'level_id' => $level->id,
            'room_id' => $room->id,
            'shift_id' => $shift->id,
            'name' => 'Form 1A',
            'section' => 'A',
            'status' => 'active',
        ]);

        $ownStudent = Student::create([
            'branch_id' => $branch->id,
            'responsible_id' => $responsible->id,
            'admission_no' => 'STU-P-001',
            'first_name' => 'Hodan',
            'last_name' => 'Abdi',
            'gender' => 'female',
            'status' => 'active',
        ]);
        $otherStudent = Student::create([
            'branch_id' => $branch->id,
            'responsible_id' => $otherResponsible->id,
            'admission_no' => 'STU-P-002',
            'first_name' => 'Secret',
            'last_name' => 'Student',
            'gender' => 'male',
            'status' => 'active',
        ]);

        StudentEnrollment::create([
            'student_id' => $ownStudent->id,
            'class_id' => $class->id,
            'academic_year_id' => $year->id,
            'enrolled_date' => '2026-09-01',
            'status' => 'active',
        ]);

        $feeType = FeeType::create(['branch_id' => $branch->id, 'name' => 'Tuition Fee', 'applies_to' => 'monthly', 'is_active' => true]);
        $account = Account::create(['branch_id' => $branch->id, 'account_name' => 'Cash', 'account_type' => 'cash', 'status' => 'active']);

        $ownCharge = Charge::create([
            'charge_no' => 'CHG-P-001',
            'student_id' => $ownStudent->id,
            'branch_id' => $branch->id,
            'fee_type_id' => $feeType->id,
            'academic_year_id' => $year->id,
            'amount' => 100,
            'issue_date' => now()->toDateString(),
            'status' => 'partial',
        ]);
        $otherCharge = Charge::create([
            'charge_no' => 'CHG-P-002',
            'student_id' => $otherStudent->id,
            'branch_id' => $branch->id,
            'fee_type_id' => $feeType->id,
            'academic_year_id' => $year->id,
            'amount' => 250,
            'issue_date' => now()->toDateString(),
            'status' => 'unpaid',
        ]);

        Receipt::create([
            'receipt_no' => 'REC-P-001',
            'charge_id' => $ownCharge->id,
            'student_id' => $ownStudent->id,
            'responsible_id' => $responsible->id,
            'branch_id' => $branch->id,
            'account_id' => $account->id,
            'amount_paid' => 40,
            'payment_date' => now()->toDateString(),
            'method' => 'cash',
            'status' => 'paid',
        ]);
        Receipt::create([
            'receipt_no' => 'REC-P-002',
            'charge_id' => $otherCharge->id,
            'student_id' => $otherStudent->id,
            'responsible_id' => $otherResponsible->id,
            'branch_id' => $branch->id,
            'account_id' => $account->id,
            'amount_paid' => 50,
            'payment_date' => now()->toDateString(),
            'method' => 'cash',
            'status' => 'paid',
        ]);

        StudentAttendance::create([
            'student_id' => $ownStudent->id,
            'class_id' => $class->id,
            'academic_year_id' => $year->id,
            'attendance_date' => now()->toDateString(),
            'status' => 'present',
        ]);

        $exam = Exam::create([
            'branch_id' => $branch->id,
            'academic_year_id' => $year->id,
            'name' => 'Midterm',
            'type' => 'midterm',
            'status' => 'published',
        ]);
        $subject = Subject::create(['branch_id' => $branch->id, 'name' => 'Mathematics', 'code' => 'MATH-P']);

        Result::create([
            'exam_id' => $exam->id,
            'student_id' => $ownStudent->id,
            'class_id' => $class->id,
            'subject_id' => $subject->id,
            'academic_year_id' => $year->id,
            'marks_obtained' => 88,
            'max_marks' => 100,
            'grade' => 'B',
            'is_pass' => true,
        ]);
        Result::create([
            'exam_id' => $exam->id,
            'student_id' => $otherStudent->id,
            'class_id' => $class->id,
            'subject_id' => $subject->id,
            'academic_year_id' => $year->id,
            'marks_obtained' => 40,
            'max_marks' => 100,
            'grade' => 'F',
            'is_pass' => false,
        ]);

        Notice::create([
            'branch_id' => $branch->id,
            'title' => 'Parent Meeting',
            'audience' => 'parents',
            'notice_date' => now()->toDateString(),
            'body' => 'Parents are invited on Saturday.',
            'status' => 'published',
        ]);
        Notice::create([
            'branch_id' => $branch->id,
            'title' => 'Staff Internal Memo',
            'audience' => 'staff',
            'notice_date' => now()->toDateString(),
            'body' => 'Teachers only.',
            'status' => 'published',
        ]);

        Sanctum::actingAs($parentUser);
        $response = $this->withHeader('X-Branch-Id', (string) $branch->id)
            ->getJson('/api/v1/school/parent/dashboard');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.parent.name', 'Amina Hassan')
            ->assertJsonPath('data.summary.children', 1)
            ->assertJsonPath('data.summary.outstanding', 60)
            ->assertJsonPath('data.summary.payments', 1)
            ->assertJsonPath('data.summary.attendance_rate', 100)
            ->assertJsonCount(1, 'data.children')
            ->assertJsonPath('data.children.0.name', 'Hodan Abdi')
            ->assertJsonPath('data.children.0.class', 'Form 1A - A')
            ->assertJsonCount(1, 'data.recent_payments')
            ->assertJsonPath('data.recent_payments.0.id', 'REC-P-001')
            ->assertJsonCount(1, 'data.recent_results')
            ->assertJsonPath('data.recent_results.0.subject', 'Mathematics')
            ->assertJsonCount(1, 'data.notices')
            ->assertJsonPath('data.notices.0.title', 'Parent Meeting');

        $headers = ['X-Branch-Id' => (string) $branch->id];
        $this->withHeaders($headers)->getJson('/api/v1/school/parent/children')
            ->assertOk()
            ->assertJsonCount(1, 'data.children')
            ->assertJsonPath('data.children.0.name', 'Hodan Abdi');

        $today = now()->toDateString();
        $this->withHeaders($headers)->getJson("/api/v1/school/parent/attendance?from_date={$today}&to_date={$today}")
            ->assertOk()
            ->assertJsonPath('data.summary.present', 1)
            ->assertJsonCount(1, 'data.records');

        $this->withHeaders($headers)->getJson('/api/v1/school/parent/results')
            ->assertOk()
            ->assertJsonCount(1, 'data.results')
            ->assertJsonPath('data.results.0.subject', 'Mathematics');

        $this->withHeaders($headers)->getJson("/api/v1/school/parent/fees?from_date={$today}&to_date={$today}")
            ->assertOk()
            ->assertJsonPath('data.summary.outstanding', 60)
            ->assertJsonCount(1, 'data.charges')
            ->assertJsonCount(1, 'data.payments');

        $this->withHeaders($headers)->getJson('/api/v1/school/parent/notices')
            ->assertOk()
            ->assertJsonCount(1, 'data.notices')
            ->assertJsonPath('data.notices.0.title', 'Parent Meeting');

        // A parent cannot request another family's student_id via query parameters.
        $this->withHeaders($headers)->getJson('/api/v1/school/parent/results?student_id=' . $otherStudent->id)
            ->assertForbidden();
    }

    public function test_non_parent_or_unlinked_parent_cannot_open_parent_dashboard(): void
    {
        $branch = Branch::create(['name' => 'Main Branch', 'code' => 'MAIN-P2', 'status' => 'active']);
        $parentRole = Role::firstOrCreate(['name' => 'parent', 'guard_name' => 'web']);
        $teacherRole = Role::firstOrCreate(['name' => 'teacher', 'guard_name' => 'web']);

        $teacher = User::factory()->create(['branch_id' => $branch->id, 'status' => 'active', 'user_type' => 'user']);
        $teacher->assignRole($teacherRole);

        Sanctum::actingAs($teacher);
        $this->withHeader('X-Branch-Id', (string) $branch->id)
            ->getJson('/api/v1/school/parent/dashboard')
            ->assertForbidden();

        $unlinkedParent = User::factory()->create(['branch_id' => $branch->id, 'status' => 'active', 'user_type' => 'user']);
        $unlinkedParent->assignRole($parentRole);

        Sanctum::actingAs($unlinkedParent);
        $this->withHeader('X-Branch-Id', (string) $branch->id)
            ->getJson('/api/v1/school/parent/dashboard')
            ->assertForbidden();
    }
}
