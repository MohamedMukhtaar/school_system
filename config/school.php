<?php

use App\Models;

/*
|--------------------------------------------------------------------------
| School resources (database/schema.sql tables exposed through the API)
|--------------------------------------------------------------------------
| GET    /api/v1/school/{resource}            list (search, filter[...], sort_by, per_page, any column=value)
| POST   /api/v1/school/{resource}            create (branch_id is filled from the current branch)
| GET    /api/v1/school/{resource}/{id}       show
| PATCH  /api/v1/school/{resource}/{id}       update
| DELETE /api/v1/school/{resource}/{id}       delete (money records cannot be deleted — set status "cancelled")
|
| permission: module name used for "view|create|edit|delete {module}" permissions,
|             or an array ['view' => …, 'create' => …, 'edit' => …, 'delete' => …].
| search:     columns used by ?search=
| with:       relations returned with each row
| reference:  [column, numbering rule] — generated on create when empty (Settings → Naming & References)
| money:      true = cannot be deleted, only cancelled
*/

$pricing = ['view' => 'view pricing', 'create' => 'edit pricing', 'edit' => 'edit pricing', 'delete' => 'edit pricing'];
$discounts = ['view' => 'view pricing', 'create' => 'manage pricing', 'edit' => 'manage pricing', 'delete' => 'manage pricing'];
$settings = ['view' => 'manage settings', 'create' => 'manage settings', 'edit' => 'manage settings', 'delete' => 'manage settings'];

return [
    'modules' => ['students', 'staff', 'academics', 'exams', 'attendance', 'finance', 'payroll'],

    'resources' => [
        // people
        'addresses' => ['model' => Models\Address::class, 'permission' => 'students', 'search' => ['district', 'village', 'area', 'city']],
        'responsibles' => ['model' => Models\Responsible::class, 'permission' => 'students', 'search' => ['name', 'phone1', 'phone2'], 'with' => []],
        'students' => ['model' => Models\Student::class, 'permission' => 'students', 'search' => ['admission_no', 'first_name', 'last_name', 'phone'], 'with' => ['currentEnrollment'], 'reference' => ['admission_no', 'Student']],
        'student-enrollments' => ['model' => Models\StudentEnrollment::class, 'permission' => 'students', 'upsert_by' => ['student_id', 'academic_year_id']],
        'class-leaders' => ['model' => Models\ClassLeader::class, 'permission' => 'students', 'with' => ['student:id,first_name,last_name', 'schoolClass:id,name']],
        'transfers' => ['model' => Models\StudentTransfer::class, 'permission' => 'transfers', 'with' => ['student:id,first_name,last_name,admission_no', 'fromBranch:id,name,code', 'toBranch:id,name,code', 'fromClass:id,name', 'toClass:id,name', 'fromAcademicYear:id,name,start_date,end_date', 'toAcademicYear:id,name,start_date,end_date', 'approvedByUser:id,name']],
        'certificates' => ['model' => Models\Certificate::class, 'permission' => 'students', 'search' => ['certificate_no', 'title'], 'with' => ['student:id,first_name,last_name'], 'reference' => ['certificate_no', 'Certificate']],

        // staff / HR
        'job-titles' => ['model' => Models\JobTitle::class, 'permission' => 'staff', 'search' => ['title', 'department']],
        'staff' => ['model' => Models\Staff::class, 'permission' => 'staff', 'search' => ['staff_no', 'first_name', 'last_name', 'phone'], 'reference' => ['staff_no', 'Employee']],
        'staff-schedules' => ['model' => Models\StaffSchedule::class, 'permission' => 'staff', 'with' => ['staff:id,first_name,last_name']],
        'staff-leaves' => ['model' => Models\StaffLeave::class, 'permission' => 'attendance', 'with' => ['approvedByUser:id,name']],
        'teacher-classes' => ['model' => Models\TeacherClass::class, 'permission' => 'academics', 'upsert_by' => ['staff_id', 'class_id', 'subject_id', 'academic_year_id']],
        'class-form-masters' => ['model' => Models\ClassFormMaster::class, 'permission' => 'staff', 'with' => ['staff:id,first_name,last_name', 'schoolClass:id,name']],

        // transport
        'buses' => ['model' => Models\Bus::class, 'permission' => 'transport', 'search' => ['bus_no', 'plate_no', 'driver_name']],

        // academics
        'academic-years' => ['model' => Models\AcademicYear::class, 'permission' => 'academics', 'search' => ['name']],
        'terms' => ['model' => Models\Term::class, 'permission' => 'academics', 'search' => ['name']],
        'stages' => ['model' => Models\Stage::class, 'permission' => 'academics', 'search' => ['name', 'code']],
        'levels' => ['model' => Models\Level::class, 'permission' => 'academics', 'search' => ['name', 'code'], 'reference' => ['code', 'Level']],
        'classes' => ['model' => Models\SchoolClass::class, 'permission' => 'academics', 'search' => ['name', 'code'], 'with' => ['classFormMasters:id,class_id,staff_id,role'], 'reference' => ['code', 'Class']],
        'subjects' => ['model' => Models\Subject::class, 'permission' => 'academics', 'search' => ['code', 'name'], 'reference' => ['code', 'Subject']],
        'class-subjects' => ['model' => Models\ClassSubject::class, 'permission' => 'academics', 'with' => ['schoolClass:id,name', 'subject:id,name']],
        'shifts' => ['model' => Models\Shift::class, 'permission' => 'academics', 'search' => ['name']],
        'periods' => ['model' => Models\Period::class, 'permission' => 'academics', 'search' => ['name']],
        'rooms' => ['model' => Models\Room::class, 'permission' => 'academics', 'search' => ['name']],
        'syllabus' => ['model' => Models\Syllabus::class, 'permission' => 'academics', 'search' => ['title'], 'with' => ['subject:id,name', 'schoolClass:id,name']],
        'staff-syllabus' => ['model' => Models\StaffSyllabus::class, 'permission' => 'academics'],
        'lesson-activities' => ['model' => Models\LessonActivity::class, 'permission' => 'academics', 'search' => ['title']],
        'activity-results' => ['model' => Models\ActivityResult::class, 'permission' => 'academics'],
        'timetable' => ['model' => Models\Timetable::class, 'permission' => 'academics', 'replaceable' => true],

        // exams
        'grading-scales' => ['model' => Models\GradingScale::class, 'permission' => 'exams', 'search' => ['name', 'grade']],
        'exams' => ['model' => Models\Exam::class, 'permission' => 'exams', 'search' => ['name'], 'with' => ['examSettings:id,exam_id,max_mark,pass_mark,weight_percent,grading_scale_id', 'term:id,name']],
        'exam-settings' => ['model' => Models\ExamSetting::class, 'permission' => 'exams'],
        'exam-schedules' => ['model' => Models\ExamSchedule::class, 'permission' => 'exams'],
        'exam-seating' => ['model' => Models\ExamSeat::class, 'permission' => 'exams', 'upsert_by' => ['exam_id', 'student_id']],
        'exam-attendance' => ['model' => Models\ExamAttendance::class, 'permission' => 'exams', 'upsert_by' => ['exam_schedule_id', 'student_id']],
        'results' => ['model' => Models\Result::class, 'permission' => 'exams', 'upsert_by' => ['exam_id', 'student_id', 'subject_id']],
        'report-cards' => ['model' => Models\ReportCard::class, 'permission' => 'exams', 'upsert_by' => ['student_id', 'academic_year_id', 'term_id']],

        // attendance
        'student-attendance' => ['model' => Models\StudentAttendance::class, 'permission' => 'attendance', 'upsert_by' => ['student_id', 'attendance_date', 'period_no']],
        'staff-attendance' => ['model' => Models\StaffAttendance::class, 'permission' => 'attendance', 'upsert_by' => ['staff_id', 'attendance_date']],

        // finance
        'accounts' => ['model' => Models\Account::class, 'permission' => 'finance', 'search' => ['account_name', 'account_no']],   // an account with money movements cannot be deleted (foreign keys)
        'account-transfers' => ['model' => Models\AccountTransfer::class, 'permission' => 'finance', 'with' => ['fromAccount:id,account_name', 'toAccount:id,account_name', 'createdByUser:id,name'], 'reference' => ['reference_no', 'Transfer'], 'money' => true],
        'fee-types' => ['model' => Models\FeeType::class, 'permission' => 'finance', 'search' => ['name']],
        'fee-structures' => ['model' => Models\FeeStructure::class, 'permission' => $pricing, 'with' => ['feeType:id,name']],
        'charges' => ['model' => Models\Charge::class, 'permission' => 'finance', 'search' => ['charge_no', 'period'], 'with' => ['feeType:id,name'], 'reference' => ['charge_no', 'Charge'], 'money' => true],
        'charge-items' => ['model' => Models\ChargeItem::class, 'permission' => 'finance'],
        'receipts' => ['model' => Models\Receipt::class, 'permission' => 'finance', 'search' => ['receipt_no', 'transaction_id'], 'with' => ['charge:id,fee_type_id,charge_no', 'charge.feeType:id,name'], 'reference' => ['receipt_no', 'Receipt'], 'money' => true],
        'expense-payments' => ['model' => Models\ExpensePayment::class, 'permission' => 'finance', 'search' => ['payment_no', 'payee'], 'reference' => ['payment_no', 'Payment'], 'money' => true],
        'other-income' => ['model' => Models\OtherIncome::class, 'permission' => 'finance', 'search' => ['source', 'reference_no'], 'with' => ['account:id,account_name', 'createdByUser:id,name'], 'reference' => ['reference_no', 'Income'], 'money' => true],
        'expense-categories' => ['model' => Models\ExpenseCategory::class, 'permission' => 'finance', 'search' => ['name']],
        'expenses' => ['model' => Models\Expense::class, 'permission' => 'finance', 'search' => ['expense_no', 'title'], 'reference' => ['expense_no', 'Expense'], 'money' => true],

        // payroll
        'payroll' => ['model' => Models\Payroll::class, 'permission' => 'payroll', 'reference' => ['payroll_no', 'Payroll'], 'money' => true],
        'payroll-items' => ['model' => Models\PayrollItem::class, 'permission' => 'payroll'],

        // pricing engine
        'discount-schemes' => ['model' => Models\DiscountScheme::class, 'permission' => $pricing, 'search' => ['name', 'code']],
        'student-discounts' => ['model' => Models\StudentDiscount::class, 'permission' => $discounts, 'with' => ['assignedByUser:id,name', 'endedByUser:id,name']],
        'tax-rules' => ['model' => Models\TaxRule::class, 'permission' => $pricing, 'search' => ['name']],

        // system
        'branch-settings' => ['model' => Models\BranchSetting::class, 'permission' => $settings, 'search' => ['key']],
        'message-logs' => ['model' => Models\MessageLog::class, 'permission' => ['view' => 'view logs', 'create' => 'view logs', 'edit' => 'view logs', 'delete' => 'view logs'], 'search' => ['recipient', 'subject']],
        'notices' => ['model' => Models\Notice::class, 'permission' => 'notices', 'search' => ['title', 'audience', 'body']],
    ],

    /* Default Naming & References rules (same as the Settings screen). {Y} year, {M} month, digits = sequence length. */
    'numbering' => [
        'Student' => ['prefix' => 'STU', 'format' => '{P}-{Y}-{SEQ}', 'digits' => 3],
        'Employee' => ['prefix' => 'EMP', 'format' => '{P}-{Y}-{SEQ}', 'digits' => 4],
        'Charge' => ['prefix' => 'INV', 'format' => '{P}-{Y}-{SEQ}', 'digits' => 4],
        'Receipt' => ['prefix' => 'RCPT', 'format' => '{P}-{SEQ}', 'digits' => 4],
        'Expense' => ['prefix' => 'EXP', 'format' => '{P}-{SEQ}', 'digits' => 4],
        'Payroll' => ['prefix' => 'PAY', 'format' => '{P}-{Y}-{M}-{SEQ}', 'digits' => 3],
        'Exam' => ['prefix' => 'EXM', 'format' => '{P}-{Y}-{SEQ}', 'digits' => 3],
        'Payment' => ['prefix' => 'EPY', 'format' => '{P}-{SEQ}', 'digits' => 4],
        'Transfer' => ['prefix' => 'TRF', 'format' => '{P}-{SEQ}', 'digits' => 4],
        'Income' => ['prefix' => 'INC', 'format' => '{P}-{SEQ}', 'digits' => 4],
        'Certificate' => ['prefix' => 'CERT', 'format' => '{P}-{Y}-{SEQ}', 'digits' => 4],
        'Level' => ['prefix' => 'LVL', 'format' => '{P}-{SEQ}', 'digits' => 2],
        'Class' => ['prefix' => 'CLS', 'format' => '{P}-{Y}-{SEQ}', 'digits' => 3],
        'Subject' => ['prefix' => 'SUB', 'format' => '{P}-{SEQ}', 'digits' => 3],
    ],
];
