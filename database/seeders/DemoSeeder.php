<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\AcademicYear;
use App\Models\Address;
use App\Models\Branch;
use App\Models\Charge;
use App\Models\ClassFormMaster;
use App\Models\Department;
use App\Models\Exam;
use App\Models\ExamSetting;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\ExpensePayment;
use App\Models\FeeStructure;
use App\Models\Level;
use App\Models\Payroll;
use App\Models\Receipt;
use App\Models\Responsible;
use App\Models\Result;
use App\Models\Room;
use App\Models\SchoolClass;
use App\Models\Shift;
use App\Models\Staff;
use App\Models\StaffAttendance;
use App\Models\Student;
use App\Models\StudentAttendance;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use App\Models\TeacherClass;
use App\Services\ReferenceNumber;
use App\Support\CurrentBranch;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

/**
 * Sample school data so the screens can be tried out:  php artisan db:seed --class=DemoSeeder
 * Fills the first branch (or the branch code given in DEMO_BRANCH) with teachers, staff, classes, ~150 students,
 * enrollments, attendance, an exam with marks, fee charges and payments, expenses and payroll.
 * It only runs on a branch that has no students yet.
 */
class DemoSeeder extends Seeder
{
    private int $seed = 2026;

    private function rand(): float
    {
        $this->seed = ($this->seed * 1103515245 + 12345) % 2147483648;
        return $this->seed / 2147483648;
    }

    private function pick(array $items): mixed
    {
        return $items[(int) floor($this->rand() * count($items))];
    }

    public function run(): void
    {
        $code = env('DEMO_BRANCH');
        $branch = $code ? Branch::where('code', $code)->firstOrFail() : Branch::orderBy('id')->firstOrFail();
        if (Student::withoutBranchScope()->where('branch_id', $branch->id)->exists()) {
            $this->command?->warn("{$branch->name} already has students — demo data not added.");
            return;
        }
        app(CurrentBranch::class)->within($branch, fn () => $this->fill($branch));
        $this->command?->info("Demo data added to {$branch->name}.");
    }

    private function fill(Branch $branch): void
    {
        (new SchoolSeeder)->seedBranch($branch);
        $year = AcademicYear::where('is_current', true)->firstOrFail();
        $today = Carbon::today();

        // subjects, shifts, rooms, departments
        $subjectNames = ['Mathematics', 'English', 'Somali', 'Arabic', 'Islamic Studies', 'Science', 'Social Studies', 'ICT'];
        $subjects = collect($subjectNames)->mapWithKeys(fn ($name, $i) => [$name => Subject::firstOrCreate(['branch_id' => $branch->id, 'code' => strtoupper(substr($name, 0, 3)) . (101 + $i)], [
            'name' => $name, 'category' => in_array($name, ['ICT', 'Social Studies']) ? 'elective' : 'core', 'weekly_periods' => [5, 5, 3, 3, 4, 4, 3, 3][$i],
        ])]);
        $morning = Shift::firstOrCreate(['branch_id' => $branch->id, 'name' => 'Morning'], ['start_time' => '07:30', 'end_time' => '12:20']);
        Shift::firstOrCreate(['branch_id' => $branch->id, 'name' => 'Afternoon'], ['start_time' => '13:00', 'end_time' => '17:30']);
        foreach ([['Sciences', 'academic'], ['Languages', 'academic'], ['Humanities', 'academic'], ['Technology', 'academic'], ['Administration', 'administrative'], ['Support Services', 'administrative']] as [$name, $type]) {
            Department::firstOrCreate(['branch_id' => $branch->id, 'name' => $name], ['type' => $type]);
        }
        foreach ([['Science Lab', 'lab'], ['ICT Lab', 'lab'], ['Library', 'library'], ['Main Hall', 'hall']] as [$name, $type]) {
            Room::firstOrCreate(['branch_id' => $branch->id, 'name' => $name], ['type' => $type, 'capacity' => 40, 'building' => 'Block B']);
        }

        // teachers and staff
        $teacherRows = [
            ['Mohamed', 'Ali', 'male', 'Mathematics', 'Sciences'], ['Hodan', 'Warsame', 'female', 'Mathematics', 'Sciences'], ['Amina', 'Yusuf', 'female', 'English', 'Languages'],
            ['Abdirahman', 'Jama', 'male', 'English', 'Languages'], ['Fadumo', 'Hirsi', 'female', 'Somali', 'Languages'], ['Ahmed', 'Nur', 'male', 'Arabic', 'Languages'],
            ['Abdullahi', 'Osman', 'male', 'Islamic Studies', 'Humanities'], ['Hassan', 'Omar', 'male', 'Science', 'Sciences'], ['Sahra', 'Mohamud', 'female', 'Science', 'Sciences'],
            ['Ilhan', 'Abdi', 'female', 'Social Studies', 'Humanities'], ['Safiya', 'Noor', 'female', 'ICT', 'Technology'], ['Yusuf', 'Farah', 'male', 'Arabic', 'Languages'],
        ];
        $teachers = collect($teacherRows)->map(fn ($t, $i) => Staff::create([
            'branch_id' => $branch->id, 'staff_no' => ReferenceNumber::next(Staff::class, 'staff_no', 'Employee'), 'staff_type' => 'teacher',
            'first_name' => $t[0], 'last_name' => $t[1], 'gender' => $t[2], 'main_subject' => $t[3], 'department' => $t[4], 'designation' => 'Teacher',
            'qualification' => 'B.Ed ' . $t[3], 'phone' => '61' . (2000000 + $i * 7919), 'joining_date' => $today->copy()->subYears(1 + $i % 6)->toDateString(), 'salary' => 600, 'max_periods' => 28,
        ]));
        $staffRows = [['Abdiqani', 'Warsame', 'male', 'Principal', 'admin', 1400], ['Nasra', 'Ali', 'female', 'Accountant', 'accountant', 750], ['Mahad', 'Yusuf', 'male', 'Registrar', 'admin', 650],
            ['Abdi', 'Gure', 'male', 'Security Guard', 'guard', 350], ['Faisa', 'Nur', 'female', 'Cleaner', 'cleaner', 300], ['Omar', 'Dahir', 'male', 'Driver', 'driver', 400]];
        $staff = collect($staffRows)->map(fn ($s, $i) => Staff::create([
            'branch_id' => $branch->id, 'staff_no' => ReferenceNumber::next(Staff::class, 'staff_no', 'Employee'), 'staff_type' => $s[4], 'first_name' => $s[0], 'last_name' => $s[1], 'gender' => $s[2],
            'designation' => $s[3], 'department' => $i < 3 ? 'Administration' : 'Support Services', 'phone' => '61' . (3000000 + $i * 6007), 'joining_date' => $today->copy()->subYears(2)->toDateString(), 'salary' => $s[5],
        ]));

        // classes (one or two sections per level), with a room and a class teacher
        $classes = collect();
        foreach ([6 => ['A', 'B'], 7 => ['A', 'B'], 8 => ['A'], 9 => ['A'], 10 => ['A'], 11 => ['A'], 12 => ['A']] as $grade => $sections) {
            $level = Level::where('name', "Grade {$grade}")->firstOrFail();
            foreach ($sections as $section) {
                $room = Room::firstOrCreate(['branch_id' => $branch->id, 'name' => "Room {$grade}{$section}"], ['type' => 'classroom', 'capacity' => 35, 'building' => 'Block A']);
                $class = SchoolClass::create(['branch_id' => $branch->id, 'level_id' => $level->id, 'academic_year_id' => $year->id, 'name' => "Grade {$grade} - {$section}", 'code' => "G{$grade}{$section}",
                    'section' => $section, 'room_id' => $room->id, 'shift_id' => $morning->id, 'capacity' => 35, 'order_no' => $grade]);
                ClassFormMaster::create(['class_id' => $class->id, 'staff_id' => $teachers[$classes->count() % $teachers->count()]->id, 'academic_year_id' => $year->id, 'role' => 'form_master', 'assigned_date' => $year->start_date]);
                $classes->push($class);
                foreach ($subjects as $name => $subject) {
                    $teacher = $teachers->first(fn ($t) => $t->main_subject === $name) ?? $teachers->first();
                    TeacherClass::create(['staff_id' => $teacher->id, 'class_id' => $class->id, 'subject_id' => $subject->id, 'academic_year_id' => $year->id, 'weekly_periods' => $subject->weekly_periods]);
                }
            }
        }

        // parents, addresses, students (brothers and sisters share a parent) and their enrollment
        $first = ['male' => ['Ahmed', 'Ilyas', 'Yusuf', 'Omar', 'Abdi', 'Hamza', 'Bilal', 'Mustafe', 'Khalid', 'Ayub', 'Liban', 'Zakaria'], 'female' => ['Ayaan', 'Maryan', 'Hodan', 'Fadumo', 'Khadija', 'Ifrah', 'Nimco', 'Sagal', 'Ubah', 'Hibo', 'Deeqa', 'Asha']];
        $surnames = ['Mohamed', 'Ahmed', 'Ali', 'Hassan', 'Abdi', 'Farah', 'Warsame', 'Jama', 'Osman', 'Nur', 'Hirsi', 'Egal', 'Duale', 'Aden', 'Ismail'];
        $districts = ['Hodan', 'Wadajir', 'Waberi', 'Hamar Weyne', 'Dharkenley', 'Yaqshid', 'Karaan'];
        $villages = ['Bakaaraha', 'Siinaay', 'Tarabuunka', 'Taleex', 'Sanca', 'KM4', 'Shibis', 'Bondhere'];
        $addresses = collect(range(0, 19))->map(fn ($i) => Address::create(['district' => $districts[$i % 7], 'village' => $villages[$i % 8], 'area' => 'Section ' . (1 + $i % 3)]));
        $students = collect();
        $parent = null;
        for ($i = 0; $i < 150; $i++) {
            if (! $parent || $this->rand() > 0.3) {
                $parent = Responsible::create(['branch_id' => $branch->id, 'name' => $this->pick($first['male']) . ' ' . $this->pick($surnames), 'phone1' => '61' . (5000000 + $i * 3571)]);
            }
            $gender = $this->rand() < 0.47 ? 'female' : 'male';
            $class = $classes[$i % $classes->count()];
            $grade = (int) filter_var($class->code, FILTER_SANITIZE_NUMBER_INT);
            $student = Student::create([
                'branch_id' => $branch->id, 'admission_no' => ReferenceNumber::next(Student::class, 'admission_no', 'Student'), 'first_name' => $this->pick($first[$gender]), 'last_name' => explode(' ', $parent->name)[1] ?? $this->pick($surnames),
                'gender' => $gender, 'dob' => Carbon::create($today->year - $grade - 6, 1 + (int) ($this->rand() * 12), 1 + (int) ($this->rand() * 27))->toDateString(),
                'pob' => $this->pick(['Mogadishu', 'Baidoa', 'Kismayo', 'Beledweyne', 'Jowhar', 'Afgooye']), 'phone' => $parent->phone1,
                'responsible_id' => $parent->id, 'address_id' => $addresses[$i % 20]->id, 'admission_date' => $year->start_date->toDateString(),
            ]);
            StudentEnrollment::create(['student_id' => $student->id, 'class_id' => $class->id, 'academic_year_id' => $year->id, 'roll_no' => (string) (intdiv($i, $classes->count()) + 1), 'enrolled_date' => $year->start_date]);
            $students->push([$student, $class]);
        }

        // attendance for the last 10 school days (Saturday – Wednesday)
        $days = collect();
        for ($d = $today->copy(); $days->count() < 10; $d->subDay()) {
            if (in_array($d->dayOfWeek, [Carbon::SATURDAY, Carbon::SUNDAY, Carbon::MONDAY, Carbon::TUESDAY, Carbon::WEDNESDAY], true)) {
                $days->push($d->toDateString());
            }
        }
        foreach ($days as $day) {
            foreach ($students as [$student, $class]) {
                $roll = $this->rand();
                StudentAttendance::create(['student_id' => $student->id, 'class_id' => $class->id, 'academic_year_id' => $year->id, 'attendance_date' => $day, 'period_no' => 0,
                    'status' => $roll < 0.85 ? 'present' : ($roll < 0.9 ? 'late' : ($roll < 0.95 ? 'excused' : 'absent'))]);
            }
            foreach ($teachers->concat($staff) as $person) {
                $roll = $this->rand();
                StaffAttendance::create(['staff_id' => $person->id, 'branch_id' => $branch->id, 'attendance_date' => $day, 'status' => $roll < 0.88 ? 'present' : ($roll < 0.95 ? 'late' : 'absent'),
                    'check_in' => $roll < 0.95 ? ($roll < 0.88 ? '07:20' : '07:45') : null, 'check_out' => $roll < 0.95 ? '12:30' : null, 'late_minutes' => $roll >= 0.88 && $roll < 0.95 ? 15 : 0]);
            }
        }

        // an exam with marks for every student and subject
        $exam = Exam::create(['branch_id' => $branch->id, 'academic_year_id' => $year->id, 'term_id' => $year->terms()->orderBy('start_date')->value('id'), 'code' => ReferenceNumber::next(Exam::class, 'code', 'Exam'),
            'name' => 'Term 1 Midterm', 'type' => 'midterm', 'start_date' => $year->start_date->copy()->addDays(45)->toDateString(), 'end_date' => $year->start_date->copy()->addDays(49)->toDateString(), 'status' => 'published']);
        ExamSetting::create(['exam_id' => $exam->id, 'max_mark' => 100, 'pass_mark' => 50]);
        foreach ($students as [$student, $class]) {
            $ability = 45 + $this->rand() * 50;
            foreach ($subjects as $subject) {
                Result::create(['exam_id' => $exam->id, 'student_id' => $student->id, 'class_id' => $class->id, 'subject_id' => $subject->id, 'academic_year_id' => $year->id,
                    'marks_obtained' => max(10, min(100, round($ability + ($this->rand() - 0.4) * 30))), 'max_marks' => 100]);
            }
        }

        // fees: tuition for this month and last month, the exam fee once; about 60% have paid
        $cash = Account::where('account_name', 'Cash on Hand')->first();
        $wallet = Account::where('account_name', 'EVC Plus Wallet')->first() ?? $cash;
        $months = [$today->copy()->subMonthNoOverflow()->startOfMonth(), $today->copy()->startOfMonth()];
        foreach ($students as [$student, $class]) {
            $fees = FeeStructure::where('level_id', $class->level_id)->where('academic_year_id', $year->id)->with('feeType')->get();
            $charges = [];
            foreach ($fees as $fee) {
                $periods = $fee->feeType->name === 'Tuition Fee' ? array_map(fn ($m) => [$m->format('Y-m'), $m->toDateString()], $months) : [['Term 1', $months[0]->toDateString()]];
                foreach ($periods as [$period, $date]) {
                    $charges[] = Charge::create(['charge_no' => ReferenceNumber::next(Charge::class, 'charge_no', 'Charge'), 'student_id' => $student->id, 'branch_id' => $branch->id, 'fee_type_id' => $fee->fee_type_id,
                        'fee_structure_id' => $fee->id, 'academic_year_id' => $year->id, 'period' => $period, 'amount' => $fee->amount, 'issue_date' => $date]);
                }
            }
            $roll = $this->rand();
            foreach ($charges as $n => $charge) {
                if ($roll < 0.6 || ($roll < 0.85 && $n === 0)) {
                    Receipt::create(['receipt_no' => ReferenceNumber::next(Receipt::class, 'receipt_no', 'Receipt'), 'charge_id' => $charge->id, 'student_id' => $student->id, 'branch_id' => $branch->id,
                        'account_id' => ($n % 2 ? $wallet : $cash)->id, 'amount_paid' => $charge->amount, 'payment_date' => $charge->issue_date->copy()->addDays(3)->min($today)->toDateString(),
                        'method' => $n % 2 ? 'mobile' : 'cash', 'transaction_id' => $n % 2 ? 'EVC' . (100000 + $student->id * 7 + $n) : null]);
                }
            }
        }

        // expenses (approved and paid) and payroll for last month
        $categories = ExpenseCategory::pluck('id', 'name');
        foreach ([['Electricity bill', 'Utilities', 180], ['Water bill', 'Utilities', 60], ['Stationery', 'Stationery', 95], ['Generator repair', 'Maintenance', 140], ['Bus fuel', 'Transport', 220], ['Cleaning supplies', 'Other', 45]] as $i => [$title, $category, $amount]) {
            $expense = Expense::create(['branch_id' => $branch->id, 'expense_no' => ReferenceNumber::next(Expense::class, 'expense_no', 'Expense'), 'title' => $title, 'expense_category_id' => $categories[$category] ?? null,
                'amount' => $amount, 'expense_date' => $today->copy()->subDays(3 + $i * 4)->toDateString(), 'status' => 'approved']);
            if ($i < 4) {
                ExpensePayment::create(['branch_id' => $branch->id, 'payment_no' => ReferenceNumber::next(ExpensePayment::class, 'payment_no', 'Payment'), 'expense_id' => $expense->id, 'payee' => ['Benadir Electric', 'Mogadishu Water', 'Office Plus', 'BuildRight Ltd'][$i],
                    'amount' => $amount, 'payment_date' => $expense->expense_date->toDateString(), 'method' => 'Cash', 'account_id' => $cash->id, 'status' => 'paid']);
            }
        }
        $last = $months[0];
        foreach ($teachers->concat($staff) as $person) {
            Payroll::create(['branch_id' => $branch->id, 'payroll_no' => ReferenceNumber::next(Payroll::class, 'payroll_no', 'Payroll', $last), 'staff_id' => $person->id, 'month' => $last->month, 'year' => $last->year,
                'basic_salary' => $person->salary, 'allowances' => 50, 'deductions' => 0, 'status' => 'pending', 'payment_method' => 'Bank Transfer']);
        }
    }
}
