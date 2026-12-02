<?php

namespace App\Services;

use App\Models\AcademicYear;
use App\Models\Exam;
use App\Models\ExamSetting;
use App\Models\FeeType;
use App\Models\JobTitle;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\Term;
use App\Models\User;
use App\Support\CurrentBranch;
use Illuminate\Database\Eloquent\Model;

/**
 * Extra work around saving a record so the screens can send simple values:
 *  - names instead of ids (fee_name → fee type, term_name → term, designation → job title)
 *  - the academic year taken from the class / exam / current year
 *  - related rows kept in step (student's class → enrollment,
 *    exam marks → exam settings)
 */
class SchoolRecordHooks
{
    /** Before save: returns the column values to write. $input is the whole request row. */
    public static function before(string $resource, Model $row, array $data, array $input): array
    {
        $fillable = $row->getFillable();

        if ($resource === 'staff' && empty($data['user_id']) && ! empty($data['email'])) {
            $data['user_id'] = User::where('email', $data['email'])->value('id');
        }

        if (! empty($input['fee_name']) && in_array('fee_type_id', $fillable, true)) {
            $data['fee_type_id'] = FeeType::firstOrCreate(
                ['branch_id' => app(CurrentBranch::class)->id(), 'name' => trim($input['fee_name'])],
                ['applies_to' => 'monthly', 'is_active' => true]
            )->id;
        }

        if (in_array('academic_year_id', $fillable, true) && empty($data['academic_year_id']) && empty($row->academic_year_id)) {
            $data['academic_year_id'] = self::yearFor($data);
        }

        if ($resource === 'exams' && array_key_exists('term_name', $input)) {
            $data['term_id'] = $input['term_name']
                ? Term::where('academic_year_id', $data['academic_year_id'] ?? $row->academic_year_id)->where('name', $input['term_name'])->value('id')
                : null;
        }

        if ($resource === 'staff' && ! empty($input['designation'])) {
            $data['job_id'] = JobTitle::firstOrCreate(
                ['branch_id' => app(CurrentBranch::class)->id(), 'title' => trim($input['designation'])],
                ['department' => $input['department'] ?? null, 'base_salary' => $input['salary'] ?? 0]
            )->id;
        }

        // results: the term comes from the exam (report cards are built per term)
        if ($resource === 'results' && ! empty($data['exam_id']) && empty($data['term_id'])) {
            $data['term_id'] = Exam::withoutBranchScope()->whereKey($data['exam_id'])->value('term_id');
        }
        // results: the class is the student's class in the exam's year
        if ($resource === 'results' && empty($data['class_id']) && empty($row->class_id) && ! empty($data['student_id'])) {
            $data['class_id'] = StudentEnrollment::where('student_id', $data['student_id'])->where('academic_year_id', $data['academic_year_id'])->value('class_id');
        }
        if ($resource === 'student-discounts' && ($data['status'] ?? null) === 'ended' && ! $row->ended_at) {
            $row->ended_by = auth()->id();
            $row->ended_at = now();
        }
        // paying a salary needs the account it is paid from and the date
        if ($resource === 'payroll' && ($data['status'] ?? $row->status) === 'paid') {
            $data['payment_date'] ??= $row->payment_date ?? now()->toDateString();
            $data['account_id'] ??= $row->account_id ?? \App\Models\Account::where('status', 'active')->orderBy('id')->value('id');
        }
        if (in_array($resource, ['student-attendance'], true) && empty($data['period_no'])) {
            $data['period_no'] = 0;   // daily attendance
        }
        return $data;
    }

    /** After save: keep the related rows in step. */
    public static function after(string $resource, Model $row, array $input): void
    {
        switch ($resource) {
            case 'staff':
                app(AutoUserProvisioner::class)->forStaff($row);
                break;

            case 'responsibles':
                app(AutoUserProvisioner::class)->forResponsible($row);
                break;

            case 'receipts':
                // Receipts can be cancelled from the generic Student Payments form. Keep the
                // linked charge authoritative even on installations without database triggers.
                $charge = \App\Models\Charge::query()->find($row->charge_id);
                if ($charge && $charge->status !== 'cancelled') {
                    $paidAmount = round((float) \App\Models\Receipt::query()
                        ->where('charge_id', $charge->id)->where('status', 'active')->sum('amount_paid'), 2);
                    $total = round((float) $charge->amount - (float) $charge->discount + (float) $charge->tax + (float) $charge->fine, 2);
                    $status = $paidAmount >= $total ? 'paid' : ($paidAmount > 0 ? 'partial' : (
                        $charge->due_date && $charge->due_date->isPast() ? 'overdue' : 'unpaid'
                    ));
                    $charge->forceFill(['paid_amount' => $paidAmount, 'status' => $status])->save();
                }
                break;

            case 'students':
                if (array_key_exists('class_id', $input) && $input['class_id']) {
                    $class = SchoolClass::withoutBranchScope()->find($input['class_id']);
                    if ($class) {
                        $status = match ($row->status) { 'graduated' => 'graduated', 'transferred' => 'transferred', 'inactive', 'dropped' => 'inactive', default => 'active' };
                        $yearId = AcademicYear::where('is_current', true)->value('id');
                        abort_unless($yearId, 422, 'Configure a current academic year before assigning a student to a class.');
                        $enrollment = StudentEnrollment::firstOrNew(['student_id' => $row->id, 'academic_year_id' => $yearId]);
                        if (! $enrollment->exists) {
                            $highest = (int) StudentEnrollment::where('class_id', $class->id)->selectRaw('MAX(CAST(roll_no AS UNSIGNED)) AS max_roll')->value('max_roll');
                            $enrollment->roll_no = (string) ($highest + 1);
                            $enrollment->enrolled_date = $row->admission_date ?? now()->toDateString();
                        }
                        $enrollment->fill(['class_id' => $class->id, 'status' => $status])->save();
                    }
                }
                app(AutoUserProvisioner::class)->forStudent($row);
                break;

            case 'exams':
                if (array_key_exists('max_marks', $input) || array_key_exists('pass_marks', $input) || array_key_exists('weight_percent', $input)) {
                    $setting = ExamSetting::firstOrNew(['exam_id' => $row->id]);
                    $setting->max_mark = $input['max_marks'] ?? $setting->max_mark ?? 100;
                    $setting->pass_mark = $input['pass_marks'] ?? $setting->pass_mark ?? 50;
                    $setting->weight_percent = $input['weight_percent'] ?? $setting->weight_percent ?? 100;
                    $setting->save();
                }
                // a new term on the exam moves its marks to that term
                if ($row->wasChanged('term_id')) {
                    \App\Models\Result::where('exam_id', $row->id)->update(['term_id' => $row->term_id]);
                }
                break;

        }
    }

    /** Academic year of a new record: from its class or exam, otherwise the branch's current year. */
    public static function yearFor(array $data): ?int
    {
        if (! empty($data['exam_id'])) {
            return Exam::withoutBranchScope()->whereKey($data['exam_id'])->value('academic_year_id');
        }
        if (! empty($data['student_id'])) {
            $year = StudentEnrollment::where('student_id', $data['student_id'])->orderByDesc('academic_year_id')->value('academic_year_id');
            if ($year) {
                return $year;
            }
        }
        return AcademicYear::where('is_current', true)->value('id');
    }
}
