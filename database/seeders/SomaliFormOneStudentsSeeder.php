<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentEnrollment;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class SomaliFormOneStudentsSeeder extends Seeder
{
    public function run(): void
    {
        $year = AcademicYear::withoutBranchScope()->where('is_current', true)->first();
        if (! $year) {
            throw new RuntimeException('Configure a current academic year first.');
        }

        $classes = SchoolClass::withoutBranchScope()
            ->whereIn('name', ['Form 1 - A', 'Form 1 - B'])
            ->get()->keyBy('name');
        if ($classes->count() !== 2) {
            throw new RuntimeException('Create Form 1 - A and Form 1 - B first.');
        }

        $students = [
            ['STU-2026-001', 'Ahmed', 'Mohamud', 'male',   '2012-03-14', 'Mogadishu', '611001001', 'Hodan Ali',   '611101001', 'Form 1 - A', '1'],
            ['STU-2026-002', 'Ayaan', 'Abdi',     'female', '2012-07-22', 'Hargeisa',  '611001002', 'Fadumo Nur',  '611101002', 'Form 1 - A', '2'],
            ['STU-2026-003', 'Yusuf', 'Hassan',   'male',   '2011-11-05', 'Kismayo',   '611001003', 'Sahra Ahmed', '611101003', 'Form 1 - A', '3'],
            ['STU-2026-004', 'Hodan', 'Warsame',  'female', '2012-01-19', 'Baidoa',    '611001004', 'Amina Osman', '611101004', 'Form 1 - B', '1'],
            ['STU-2026-005', 'Abdirahman', 'Jama','male',   '2011-09-08', 'Bosaso',    '611001005', 'Maryan Ali',  '611101005', 'Form 1 - B', '2'],
            ['STU-2026-006', 'Ifrah', 'Ismail',   'female', '2012-05-27', 'Galkayo',   '611001006', 'Khadija Nur', '611101006', 'Form 1 - B', '3'],
        ];

        DB::transaction(function () use ($students, $classes, $year) {
            foreach ($students as [$admission, $first, $last, $gender, $dob, $pob, $phone, $mother, $motherPhone, $className, $roll]) {
                $student = Student::withoutBranchScope()->updateOrCreate(
                    ['admission_no' => $admission],
                    [
                        'branch_id' => $year->branch_id,
                        'first_name' => $first,
                        'last_name' => $last,
                        'gender' => $gender,
                        'dob' => $dob,
                        'pob' => $pob,
                        'phone' => $phone,
                        'mother_name' => $mother,
                        'mother_phone' => $motherPhone,
                        'admission_date' => '2026-10-12',
                        'status' => 'active',
                    ]
                );

                StudentEnrollment::withoutBranchScope()->updateOrCreate(
                    ['student_id' => $student->id, 'academic_year_id' => $year->id],
                    [
                        'class_id' => $classes[$className]->id,
                        'roll_no' => $roll,
                        'enrolled_date' => '2026-10-12',
                        'status' => 'active',
                    ]
                );
            }
        });
    }
}
