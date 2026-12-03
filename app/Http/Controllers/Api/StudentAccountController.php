<?php

namespace App\Http\Controllers\Api;

use App\Models\Charge;
use App\Models\Account;
use App\Models\FeeStructure;
use App\Models\Receipt;
use App\Models\Student;
use App\Models\StudentDiscount;
use App\Models\StudentEnrollment;
use App\Models\TaxRule;
use App\Services\ReferenceNumber;
use App\Support\CurrentBranch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Student Charges / Student Payments / Student Financial Statement on top of the schema tables
 * charges, receipts, fee_structures, student_discounts and tax_rules.
 */
class StudentAccountController extends BaseController
{
    /** Date | Reference | Description | Debit | Credit | Balance */
    public function statement(Request $request, $studentId)
    {
        abort_unless($request->user()->can('view charges') || $request->user()->can('view receipts'), 403);
        $student = Student::findOrFail($studentId);
        $lines = collect();
        Charge::with('feeType:id,name')->where('student_id', $student->id)->where('status', '!=', 'cancelled')->get()
            ->each(function (Charge $c) use ($lines) {
                $fee = $c->feeType?->name ?? 'Charge';
                $date = $c->issue_date->format('Y-m-d');
                $lines->push(['date' => $date, 'ref' => $c->charge_no, 'description' => trim($fee . ' – ' . $this->periodLabel((string) $c->period), ' –'), 'debit' => (float) $c->amount + (float) $c->fine, 'credit' => 0, 'kind' => 'charge']);
                if ($c->tax > 0) $lines->push(['date' => $date, 'ref' => $c->charge_no, 'description' => "Tax on {$fee}", 'debit' => (float) $c->tax, 'credit' => 0, 'kind' => 'tax']);
                if ($c->discount > 0) $lines->push(['date' => $date, 'ref' => $c->charge_no, 'description' => "Discount on {$fee}" . ($c->discount_note ? " – {$c->discount_note}" : ''), 'debit' => 0, 'credit' => (float) $c->discount, 'kind' => 'discount']);
            });
        Receipt::with('charge.feeType:id,name')->where('student_id', $student->id)->where('status', 'active')->get()
            ->each(fn (Receipt $r) => $lines->push([
                'date' => $r->payment_date->format('Y-m-d'), 'ref' => $r->receipt_no,
                'description' => 'Payment – ' . ($r->charge?->feeType?->name ?? 'Fees') . " ({$r->method}" . ($r->transaction_id ? " {$r->transaction_id}" : '') . ')',
                'debit' => 0, 'credit' => (float) $r->amount_paid, 'kind' => 'payment',
            ]));

        $order = ['charge' => 0, 'tax' => 1, 'discount' => 2, 'payment' => 3];
        $balance = 0;
        $rows = $lines->sort(fn ($a, $b) => [$a['date'], $order[$a['kind']], $a['ref']] <=> [$b['date'], $order[$b['kind']], $b['ref']])
            ->values()
            ->map(function ($line) use (&$balance) {
                $balance = round($balance + $line['debit'] - $line['credit'], 2);
                return $line + ['balance' => $balance];
            });

        return $this->successResponse([
            'student' => $student->only(['id', 'admission_no', 'full_name', 'phone']),
            'lines' => $rows,
            'totals' => [
                'charges' => round($rows->whereIn('kind', ['charge', 'tax'])->sum('debit'), 2),
                'discounts' => round($rows->where('kind', 'discount')->sum('credit'), 2),
                'paid' => round($rows->where('kind', 'payment')->sum('credit'), 2),
                'balance' => $balance,
            ],
        ]);
    }

    /**
     * Charge students from the fee structure: scope = all | level | class | student, one period.
     * A student already charged for the same fee and period is skipped (no duplicate charges).
     */
    public function charge(Request $request)
    {
        abort_unless($request->user()->can('create charges'), 403);
        $data = $request->validate([
            'fee_structure_id' => ['required', 'integer', 'exists:fee_structures,id'],
            'scope' => ['required', Rule::in(['all', 'level', 'class', 'student'])],
            'level_id' => ['required_if:scope,level', 'nullable', 'integer'],
            'class_id' => ['required_if:scope,class', 'nullable', 'integer'],
            'student_id' => ['required_if:scope,student', 'nullable', 'integer'],
            'issue_date' => ['required', 'date'],
            'due_date' => ['nullable', 'date', 'after_or_equal:issue_date'],
            'period' => ['required', 'string', 'max:20'],
        ]);
        $structure = FeeStructure::with('feeType')->findOrFail($data['fee_structure_id']);
        $branchId = app(CurrentBranch::class)->id();
        abort_unless($branchId, 422, 'Choose a branch first.');

        $enrollments = StudentEnrollment::query()
            ->where('academic_year_id', $structure->academic_year_id)
            ->where('status', 'active')
            ->whereHas('student', fn ($q) => $q->where('status', 'active'))
            ->when($structure->level_id, fn ($q) => $q->whereHas('schoolClass', fn ($c) => $c->where('level_id', $structure->level_id)))
            ->when($structure->class_id, fn ($q) => $q->where('class_id', $structure->class_id))
            ->when($data['scope'] === 'level', fn ($q) => $q->whereHas('schoolClass', fn ($c) => $c->where('level_id', $data['level_id'])))
            ->when($data['scope'] === 'class', fn ($q) => $q->where('class_id', $data['class_id']))
            ->when($data['scope'] === 'student', fn ($q) => $q->where('student_id', $data['student_id']))
            ->get();

        $created = [];
        $skipped = 0;
        DB::transaction(function () use ($enrollments, $structure, $data, $branchId, $request, &$created, &$skipped) {
            foreach ($enrollments as $enrollment) {
                $exists = Charge::where('student_id', $enrollment->student_id)->where('fee_type_id', $structure->fee_type_id)
                    ->where('period', $data['period'])->where('status', '!=', 'cancelled')->exists();
                if ($exists) {
                    $skipped++;
                    continue;
                }
                [$discount, $note] = $this->discountFor($enrollment->student_id, $structure->fee_type_id, (float) $structure->amount, $data['issue_date']);
                $tax = $this->taxFor($structure->fee_type_id, (float) $structure->amount - $discount);
                $created[] = Charge::create([
                    'charge_no' => ReferenceNumber::next(Charge::class, 'charge_no', 'Charge'),
                    'student_id' => $enrollment->student_id,
                    'branch_id' => $branchId,
                    'fee_type_id' => $structure->fee_type_id,
                    'fee_structure_id' => $structure->id,
                    'academic_year_id' => $structure->academic_year_id,
                    'period' => $data['period'],
                    'amount' => $structure->amount,
                    'discount' => $discount,
                    'discount_note' => $note,
                    'tax' => $tax,
                    'issue_date' => $data['issue_date'],
                    'due_date' => $data['due_date'] ?? $structure->due_date,
                    'created_by' => $request->user()->id,
                ])->id;
            }
        });
        return $this->successResponse(['created' => count($created), 'skipped_duplicates' => $skipped, 'charge_ids' => $created],
            count($created) . ' student(s) charged' . ($skipped ? ", {$skipped} already charged for {$data['period']}" : ''));
    }

    /**
     * Record a payment for a student. The amount is applied to the oldest open charges first
     * (optionally only one fee type); one receipt per charge, all sharing the same transaction.
     */
    public function pay(Request $request)
    {
        abort_unless($request->user()->can('create receipts'), 403);
        $data = $request->validate([
            'student_id' => ['required', 'integer'],
            'account_id' => ['required', 'integer', 'exists:accounts,id'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'payment_date' => ['required', 'date'],
            'method' => ['required', Rule::in(['cash', 'bank', 'card', 'mobile', 'cheque'])],
            'fee_type_id' => ['nullable', 'integer'],
            'fee_name' => ['nullable', 'string', 'max:150'],
            'transaction_id' => ['nullable', 'string', 'max:100'],
            'remarks' => ['nullable', 'string', 'max:255'],
        ]);
        $student = Student::findOrFail($data['student_id']);
        if (! empty($data['fee_name']) && empty($data['fee_type_id'])) {
            $data['fee_type_id'] = \App\Models\FeeType::where('name', $data['fee_name'])->value('id');
            abort_unless($data['fee_type_id'], 422, "Nothing is owed for {$data['fee_name']}. Charge the student first in Student Charges.");
        }
        $account = Account::where('status', 'active')->findOrFail($data['account_id']); // branch-scoped by the model
        $expectedAccountType = match ($data['method']) {
            'cash' => 'cash',
            'bank', 'card', 'cheque' => 'bank',
            'mobile' => 'mobile',
        };
        if ($account->account_type !== $expectedAccountType) {
            return $this->errorResponse('The selected payment method must use a matching active Finance Account.', [], 422);
        }

        // Lock the open charges while checking and applying the payment. This keeps two cashiers
        // from both accepting an amount that would overpay the same student charge.
        $receipts = DB::transaction(function () use ($data, $student, $request) {
            $open = Charge::where('student_id', $student->id)->whereIn('status', ['unpaid', 'partial', 'overdue'])
                ->when($data['fee_type_id'] ?? null, fn ($q, $fee) => $q->where('fee_type_id', $fee))
                ->orderBy('issue_date')->orderBy('id')->lockForUpdate()->get();
            $owed = round($open->sum('balance'), 2);
            if ($data['amount'] > $owed) {
                throw ValidationException::withMessages(['amount' => [$owed <= 0
                    ? 'Nothing is owed for this fee. Charge the student first in Student Charges.'
                    : "Only \${$owed} is owed. Record the payment for that amount or less."]]);
            }
            $left = (float) $data['amount'];
            $made = [];
            foreach ($open as $charge) {
                if ($left <= 0) break;
                $pay = min($left, (float) $charge->balance);
                $made[] = Receipt::create([
                    'receipt_no' => ReferenceNumber::next(Receipt::class, 'receipt_no', 'Receipt'),
                    'charge_id' => $charge->id,
                    'student_id' => $student->id,
                    'branch_id' => $charge->branch_id,
                    'account_id' => $data['account_id'],
                    'amount_paid' => $pay,
                    'payment_date' => $data['payment_date'],
                    'method' => $data['method'],
                    'transaction_id' => $data['transaction_id'] ?? null,
                    'remarks' => $data['remarks'] ?? null,
                    'received_by' => $request->user()->id,
                ]);
                // MySQL installations also do this in a trigger. Persist it here as well so
                // the balance is correct on every supported database and not only after a reload.
                $paidAmount = round((float) Receipt::where('charge_id', $charge->id)->where('status', 'active')->sum('amount_paid'), 2);
                $chargeTotal = round((float) $charge->amount - (float) $charge->discount + (float) $charge->tax + (float) $charge->fine, 2);
                Charge::whereKey($charge->id)->update([
                    'paid_amount' => $paidAmount,
                    'status' => $paidAmount >= $chargeTotal ? 'paid' : 'partial',
                ]);
                $left = round($left - $pay, 2);
            }
            return $made;
        });
        Account::recalculateBalances($account->id);
        $ids = collect($receipts)->pluck('id');
        return $this->createdResponse(Receipt::whereIn('id', $ids)->with(['charge:id,fee_type_id,charge_no', 'charge.feeType:id,name', 'editor:id,name'])->get(), 'Payment recorded');
    }

    /** "2026-09" -> "September 2026"; term / year periods stay as they are. */
    private function periodLabel(string $period): string
    {
        return preg_match('/^\d{4}-\d{2}$/', $period) ? \Carbon\Carbon::createFromFormat('Y-m-d', "{$period}-01")->format('F Y') : $period;
    }

    /** Active, approved student discounts for this fee on this date (percentage or fixed). */
    private function discountFor(int $studentId, int $feeTypeId, float $amount, string $date): array
    {
        $awards = StudentDiscount::with('discountScheme:id,name')
            ->where('student_id', $studentId)->where('status', 'active')
            ->where('start_date', '<=', $date)
            ->where(fn ($q) => $q->whereNull('end_date')->orWhere('end_date', '>=', $date))
            ->get()
            ->filter(fn ($a) => $this->covers($a->applies_to, $feeTypeId));
        $best = $awards->map(fn ($a) => [
            min($amount, $a->mode === 'fixed' ? (float) $a->value : round($amount * (float) $a->value / 100, 2)),
            $a->discountScheme?->name,
        ])->sortByDesc(0)->first();
        return $best ?: [0, null];
    }

    /** applies_to holds fee type ids or fee names (the Pricing Engine saves names); empty = every fee. */
    private function covers(?array $appliesTo, int $feeTypeId): bool
    {
        if (empty($appliesTo)) {
            return true;
        }
        static $names = [];
        $names[$feeTypeId] ??= \App\Models\FeeType::withoutBranchScope()->whereKey($feeTypeId)->value('name');
        return in_array($feeTypeId, array_map('intval', array_filter($appliesTo, 'is_numeric')), true) || in_array($names[$feeTypeId], $appliesTo, true);
    }

    private function taxFor(int $feeTypeId, float $taxable): float
    {
        return round(TaxRule::where('status', 'active')->where('mode', 'exclusive')->get()
            ->filter(fn ($t) => $this->covers($t->applies_to, $feeTypeId))
            ->sum(fn ($t) => $taxable * (float) $t->rate / 100), 2);
    }
}
