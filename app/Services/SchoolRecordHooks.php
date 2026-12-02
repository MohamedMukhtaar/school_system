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
        // paying an expense needs an active Finance Account with sufficient balance
        if ($resource === 'expense-payments' && ($data['status'] ?? $row->status ?? 'paid') === 'paid') {
            $accountId = $data['account_id'] ?? $row->account_id;
            $account = $accountId ? \App\Models\Account::where('status', 'active')->lockForUpdate()->find($accountId) : null;
            abort_unless($account, 422, 'Select an active Finance Account to pay this expense from.');
            $data['method'] ??= match ($account->account_type) {
                'bank' => 'Bank Transfer',
                'mobile' => 'Mobile Wallet',
                default => 'Cash',
            };
            \App\Models\Account::recalculateBalances($account->id);
            $account->refresh();
            $amount = (float) ($data['amount'] ?? $row->amount ?? 0);
            $prevSameAccount = ($row->exists && $row->status === 'paid' && (int) $row->account_id === (int) $account->id) ? (float) $row->amount : 0.0;
            $label = $account->institution ?: $account->account_name;
            abort_if(
                $amount - $prevSameAccount > (float) $account->current_balance + 0.001,
                422,
                "Insufficient balance in {$label}: available \$" . number_format((float) $account->current_balance, 2) . '.'
            );
        }
        // transferring money checks source account has sufficient balance
        if ($resource === 'account-transfers' && ($data['status'] ?? $row->status ?? 'active') === 'active') {
            $fromId = $data['from_account_id'] ?? $row->from_account_id;
            $fromAccount = $fromId ? \App\Models\Account::where('status', 'active')->lockForUpdate()->find($fromId) : null;
            abort_unless($fromAccount, 422, 'Select an active source Finance Account.');
            \App\Models\Account::recalculateBalances($fromAccount->id);
            $fromAccount->refresh();
            $amount = (float) ($data['amount'] ?? $row->amount ?? 0);
            $prevSame = ($row->exists && $row->status === 'active' && (int) $row->from_account_id === (int) $fromAccount->id) ? (float) $row->amount : 0.0;
            $label = $fromAccount->institution ?: $fromAccount->account_name;
            abort_if(
                $amount - $prevSame > (float) $fromAccount->current_balance + 0.001,
                422,
                "Insufficient balance in {$label}: available \$" . number_format((float) $fromAccount->current_balance, 2) . '.'
            );
        }
        // paying a salary needs the account it is paid from, the date, and sufficient balance
        if ($resource === 'payroll' && ($data['status'] ?? $row->status) === 'paid') {
            $data['payment_date'] ??= $row->payment_date ?? now()->toDateString();
            $data['account_id'] ??= $row->account_id ?? \App\Models\Account::where('status', 'active')->orderBy('id')->value('id');
            $account = $data['account_id'] ? \App\Models\Account::where('status', 'active')->lockForUpdate()->find($data['account_id']) : null;
            abort_unless($account, 422, 'Select an active Finance Account to pay this salary from.');
            \App\Models\Account::recalculateBalances($account->id);
            $account->refresh();
            $net = (float) ($data['basic_salary'] ?? $row->basic_salary ?? 0)
                + (float) ($data['allowances'] ?? $row->allowances ?? 0)
                - (float) ($data['deductions'] ?? $row->deductions ?? 0);
            $prevSame = ($row->exists && $row->status === 'paid' && (int) $row->account_id === (int) $account->id) ? (float) $row->net_salary : 0.0;
            $label = $account->institution ?: $account->account_name;
            abort_if(
                $net - $prevSame > (float) $account->current_balance + 0.001,
                422,
                "Insufficient balance in {$label}: available \$" . number_format((float) $account->current_balance, 2) . '.'
            );
        }
        if (in_array($resource, ['student-attendance'], true) && empty($data['period_no'])) {
            $data['period_no'] = 0;   // daily attendance
        }
        return $data;
    }

    /** After save: keep the related rows in step. */
    public static function after(string $resource, Model $row, array $input, ?array $old = null): void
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
        if (in_array($resource, ['accounts', 'receipts', 'other-income', 'account-transfers', 'expenses', 'expense-payments', 'payroll'], true)) {
            $accountIds = array_filter([
                $resource === 'accounts' ? $row->id : null,
                $row->getAttribute('account_id'),
                $row->getAttribute('from_account_id'),
                $row->getAttribute('to_account_id'),
                $old['account_id'] ?? null,
                $old['from_account_id'] ?? null,
                $old['to_account_id'] ?? null,
            ], fn ($v) => $v !== null && $v !== '');
            if ($accountIds) {
                \App\Models\Account::recalculateBalances(...array_map('intval', $accountIds));
            }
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
