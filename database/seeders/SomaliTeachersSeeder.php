<?php

namespace Database\Seeders;

use App\Models\Branch;
use App\Models\Staff;
use App\Models\Subject;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class SomaliTeachersSeeder extends Seeder
{
    public function run(): void
    {
        $branch = Branch::query()->orderBy('id')->first();
        if (! $branch) {
            throw new RuntimeException('Create a school branch first.');
        }

        $teachers = [
            ['TCH-2026-0001', 'Mohamed', 'Ali',      'male',   '1988-04-12', 'Mogadishu', '611200001', 'mohamed.ali@school.test',   'Math',    'Bachelor of Mathematics'],
            ['TCH-2026-0002', 'Hodan',   'Warsame',  'female', '1991-09-23', 'Hargeisa',  '611200002', 'hodan.warsame@school.test', 'Biology', 'Bachelor of Biology'],
            ['TCH-2026-0003', 'Ahmed',   'Nur',      'male',   '1986-02-16', 'Kismayo',   '611200003', 'ahmed.nur@school.test',     'Physics', 'Bachelor of Physics'],
            ['TCH-2026-0004', 'Amina',   'Yusuf',    'female', '1993-07-08', 'Baidoa',    '611200004', 'amina.yusuf@school.test',   'Arabic',  'Bachelor of Arabic'],
            ['TCH-2026-0005', 'Abdiqadir', 'Hassan', 'male',   '1989-05-19', 'Mogadishu', '611200005', 'abdiqadir.hassan@school.test', 'English',         'Bachelor of English'],
            ['TCH-2026-0006', 'Fadumo',    'Mohamed','female', '1992-11-06', 'Burao',     '611200006', 'fadumo.mohamed@school.test',   'Somali',          'Bachelor of Somali'],
            ['TCH-2026-0007', 'Yusuf',     'Abdullahi','male', '1987-08-14', 'Bosaso',    '611200007', 'yusuf.abdullahi@school.test',  'Islamic Studies', 'Bachelor of Islamic Studies'],
            ['TCH-2026-0008', 'Sahra',     'Aden',   'female', '1994-03-27', 'Beledweyne','611200008', 'sahra.aden@school.test',        'ICT',             'Bachelor of Information Technology'],
        ];

        $subjects = [
            ['ENG', 'English', 'theory', 4],
            ['SOM', 'Somali', 'theory', 4],
            ['ISL', 'Islamic Studies', 'theory', 3],
            ['ICT', 'ICT', 'both', 3],
        ];

        DB::transaction(function () use ($teachers, $subjects, $branch) {
            foreach ($teachers as [$number, $first, $last, $gender, $dob, $pob, $phone, $email, $subject, $qualification]) {
                Staff::withoutBranchScope()->updateOrCreate(
                    ['staff_no' => $number],
                    [
                        'branch_id' => $branch->id,
                        'staff_type' => 'teacher',
                        'designation' => 'Teacher',
                        'main_subject' => $subject,
                        'qualification' => $qualification,
                        'max_periods' => 28,
                        'first_name' => $first,
                        'last_name' => $last,
                        'gender' => $gender,
                        'dob' => $dob,
                        'pob' => $pob,
                        'phone' => $phone,
                        'email' => $email,
                        'joining_date' => '2026-10-12',
                        'salary' => 0,
                        'status' => 'active',
                    ]
                );
            }

            foreach ($subjects as [$code, $name, $type, $weeklyPeriods]) {
                Subject::withoutBranchScope()->updateOrCreate(
                    ['branch_id' => $branch->id, 'code' => $code],
                    [
                        'name' => $name,
                        'type' => $type,
                        'category' => 'core',
                        'weekly_periods' => $weeklyPeriods,
                        'status' => 'active',
                    ]
                );
            }
        });
    }
}
