<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Charge;
use App\Models\PaymentPlan;
use App\Models\Receipt;
use App\Models\Responsible;
use App\Services\ReferenceNumber;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Guardian-facing finance workflow.
 *
 * A guardian payment is always allocated to one existing student charge. This
 * prevents the guardian ledger from becoming a second, conflicting balance.
 */
class ResponsibleFinanceController extends Controller
{
    use ApiResponseTrait;

    public function charges(Request $request)
    {
        $this->allow($request, 'view charges');

        return $this->successResponse($this->chargeRows());
    }

    public function openCharges(Request $request)
    {
        $this->allow($request, 'view charges');

        return $this->successResponse($this->chargeRows(true));
    }

    public function payments(Request $request)
    {
        $this->allow($request, 'view receipts');

        $rows = Receipt::query()->whereNotNull('responsible_id')
            ->with([
                'responsible:id,name,phone1',
                'student:id,first_name,last_name,admission_no',
                'charge:id,charge_no,fee_type_id',
                'charge.feeType:id,name',
                'account:id,account_name,account_type',
                'paymentPlan:id,charge_id,status',
                'receivedByUser:id,name',
            ])
            ->latest('payment_date')->latest('id')->get()
            ->map(fn (Receipt $receipt) => $this->paymentRow($receipt))->values();

        return $this->successResponse($rows);
    }

    public function plans(Request $request)
    {
        $this->allow($request, 'view charges');

        $plans = PaymentPlan::query()->with([
            'responsible:id,name,phone1',
            'student:id,first_name,last_name,admission_no',
            'charge:id,charge_no,fee_type_id,balance,status',
            'charge.feeType:id,name',
            'createdByUser:id,name',
        ])->latest()->get();
        $paid = Receipt::query()->whereIn('payment_plan_id', $plans->pluck('id'))
            ->where('status', 'active')->selectRaw('payment_plan_id, SUM(amount_paid) as total')
            ->groupBy('payment_plan_id')->pluck('total', 'payment_plan_id');

        return $this->successResponse($plans->map(fn (PaymentPlan $plan) => $this->planRow($plan, (float) ($paid[$plan->id] ?? 0)))->values());
    }

    public function storePlan(Request $request)
    {
        $this->allow($request, 'create charges');
        $data = $request->validate([
            'responsible_id' => ['required', 'integer', 'exists:responsibles,id'],
            'charge_id' => ['required', 'integer', 'exists:charges,id'],
            'installment_amount' => ['required', 'numeric', 'gt:0'],
            'frequency' => ['required', 'in:weekly,monthly'],
            'start_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $plan = DB::transaction(function () use ($data, $request) {
            $responsible = Responsible::findOrFail($data['responsible_id']);
            $charge = Charge::with('student:id,responsible_id')->lockForUpdate()->findOrFail($data['charge_id']);
            $this->assertResponsibleCharge($responsible, $charge);

            $balance = round((float) $charge->balance, 2);
            if ($balance <= 0 || ! in_array($charge->status, ['unpaid', 'partial', 'overdue'], true)) {
                throw ValidationException::withMessages(['charge_id' => ['This charge has already been paid or cancelled.']]);
            }
            if ((float) $data['installment_amount'] > $balance) {
                throw ValidationException::withMessages(['installment_amount' => ["Installment amount cannot be more than the remaining balance of {$balance}."]]);
            }
            if (PaymentPlan::where('charge_id', $charge->id)->where('status', 'active')->exists()) {
                throw ValidationException::withMessages(['charge_id' => ['This charge already has an active payment plan. Cancel it before creating another one.']]);
            }

            return PaymentPlan::create([
                'branch_id' => $charge->branch_id,
                'responsible_id' => $responsible->id,
                'student_id' => $charge->student_id,
                'charge_id' => $charge->id,
                'planned_amount' => $balance,
                'installment_amount' => $data['installment_amount'],
                'installments' => (int) ceil($balance / (float) $data['installment_amount']),
                'frequency' => $data['frequency'],
                'start_date' => $data['start_date'],
                'status' => 'active',
                'notes' => $data['notes'] ?? null,
                'created_by' => $request->user()->id,
            ]);
        });

        $plan->load(['responsible:id,name,phone1', 'student:id,first_name,last_name,admission_no', 'charge:id,charge_no,fee_type_id,balance,status', 'charge.feeType:id,name', 'createdByUser:id,name']);

        return $this->createdResponse($this->planRow($plan), 'Payment plan created.');
    }

    public function cancelPlan(Request $request, int $id)
    {
        $this->allow($request, 'edit charges');
        $request->validate(['notes' => ['nullable', 'string', 'max:1000']]);
        $plan = PaymentPlan::findOrFail($id);
        abort_if($plan->status === 'completed', 422, 'A completed payment plan cannot be cancelled.');

        $plan->forceFill([
            'status' => 'cancelled',
            'notes' => trim(($plan->notes ? $plan->notes . "\n" : '') . ($request->input('notes') ?: 'Cancelled')),
        ])->save();

        return $this->successResponse($this->planRow($plan), 'Payment plan cancelled.');
    }

    public function storePayment(Request $request)
    {
        $this->allow($request, 'create receipts');
        $data = $request->validate([
            'responsible_id' => ['required', 'integer', 'exists:responsibles,id'],
            'charge_id' => ['required', 'integer', 'exists:charges,id'],
            'payment_plan_id' => ['nullable', 'integer', 'exists:payment_plans,id'],
            'account_id' => ['required', 'integer', 'exists:accounts,id'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'payment_date' => ['required', 'date'],
            'transaction_id' => ['nullable', 'string', 'max:100'],
            'remarks' => ['nullable', 'string', 'max:255'],
        ]);

        $receipt = DB::transaction(function () use ($data, $request) {
            $responsible = Responsible::findOrFail($data['responsible_id']);
            $charge = Charge::with('student:id,responsible_id')->lockForUpdate()->findOrFail($data['charge_id']);
            $this->assertResponsibleCharge($responsible, $charge);
            $account = Account::where('status', 'active')->lockForUpdate()->findOrFail($data['account_id']);
            $balance = round((float) $charge->balance, 2);

            if ($balance <= 0 || ! in_array($charge->status, ['unpaid', 'partial', 'overdue'], true)) {
                throw ValidationException::withMessages(['charge_id' => ['This charge has already been paid or cancelled.']]);
            }
            if ((float) $data['amount'] > $balance) {
                throw ValidationException::withMessages(['amount' => ["Only {$balance} remains on this charge."]]);
            }

            $plan = null;
            if (! empty($data['payment_plan_id'])) {
                $plan = PaymentPlan::lockForUpdate()->findOrFail($data['payment_plan_id']);
                abort_unless($plan->status === 'active' && (int) $plan->charge_id === (int) $charge->id && (int) $plan->responsible_id === (int) $responsible->id, 422, 'Choose an active payment plan for this responsible charge.');
                $planPaid = (float) Receipt::where('payment_plan_id', $plan->id)->where('status', 'active')->sum('amount_paid');
                if ((float) $data['amount'] > round((float) $plan->planned_amount - $planPaid, 2)) {
                    throw ValidationException::withMessages(['amount' => ['Payment is more than the amount remaining on this payment plan.']]);
                }
            }

            $receipt = Receipt::create([
                'receipt_no' => ReferenceNumber::next(Receipt::class, 'receipt_no', 'Receipt'),
                'charge_id' => $charge->id,
                'student_id' => $charge->student_id,
                'responsible_id' => $responsible->id,
                'payment_plan_id' => $plan?->id,
                'branch_id' => $charge->branch_id,
                'account_id' => $account->id,
                'amount_paid' => $data['amount'],
                'payment_date' => $data['payment_date'],
                'method' => $account->account_type,
                'transaction_id' => $data['transaction_id'] ?? null,
                'remarks' => $data['remarks'] ?? null,
                'received_by' => $request->user()->id,
            ]);

            $paid = round((float) Receipt::where('charge_id', $charge->id)->where('status', 'active')->sum('amount_paid'), 2);
            $total = round((float) $charge->amount - (float) $charge->discount + (float) $charge->tax + (float) $charge->fine, 2);
            $charge->forceFill(['paid_amount' => $paid, 'status' => $paid >= $total ? 'paid' : 'partial'])->save();

            if ($plan) {
                $paidToPlan = round((float) Receipt::where('payment_plan_id', $plan->id)->where('status', 'active')->sum('amount_paid'), 2);
                if ($paidToPlan >= (float) $plan->planned_amount) {
                    $plan->forceFill(['status' => 'completed'])->save();
                }
            }

            return $receipt;
        });
        Account::recalculateBalances($receipt->account_id);

        $receipt->load(['responsible:id,name,phone1', 'student:id,first_name,last_name,admission_no', 'charge:id,charge_no,fee_type_id', 'charge.feeType:id,name', 'account:id,account_name,account_type', 'paymentPlan:id,charge_id,status', 'receivedByUser:id,name']);

        return $this->createdResponse($this->paymentRow($receipt), 'Responsible payment recorded.');
    }

    /** @return \Illuminate\Support\Collection<int, array<string, mixed>> */
    private function chargeRows(bool $onlyOpen = false)
    {
        return Charge::query()->with([
            'student:id,responsible_id,first_name,last_name,admission_no',
            'student.responsible:id,name,phone1',
            'feeType:id,name',
        ])
            ->whereHas('student', fn ($students) => $students->whereNotNull('responsible_id'))
            ->where('status', '!=', 'cancelled')
            ->when($onlyOpen, fn ($charges) => $charges->whereIn('status', ['unpaid', 'partial', 'overdue'])->where('balance', '>', 0))
            ->latest('issue_date')->latest('id')->get()
            ->map(fn (Charge $charge) => $this->chargeRow($charge))->values();
    }

    private function chargeRow(Charge $charge): array
    {
        return [
            'id' => (string) $charge->id,
            'charge_id' => $charge->id,
            'reference' => $charge->charge_no,
            'responsible_id' => $charge->student?->responsible_id,
            'responsible' => $charge->student?->responsible?->name ?? 'No responsible',
            'phone' => $charge->student?->responsible?->phone1,
            'student_id' => $charge->student_id,
            'student' => $charge->student?->full_name ?? '—',
            'admission_no' => $charge->student?->admission_no,
            'fee' => $charge->feeType?->name ?? 'Charge',
            'issue_date' => $charge->issue_date?->format('Y-m-d'),
            'due_date' => $charge->due_date?->format('Y-m-d'),
            'amount' => (float) $charge->total_amount,
            'paid_amount' => (float) $charge->paid_amount,
            'balance' => (float) $charge->balance,
            'status' => $charge->status,
        ];
    }

    private function paymentRow(Receipt $receipt): array
    {
        return [
            'id' => (string) $receipt->id,
            'receipt_no' => $receipt->receipt_no,
            'responsible' => $receipt->responsible?->name ?? '—',
            'student' => $receipt->student?->full_name ?? '—',
            'charge_no' => $receipt->charge?->charge_no ?? '—',
            'fee' => $receipt->charge?->feeType?->name ?? 'Charge',
            'amount' => (float) $receipt->amount_paid,
            'payment_date' => $receipt->payment_date?->format('Y-m-d'),
            'account' => $receipt->account?->account_name ?? '—',
            'method' => $receipt->method,
            'reference' => $receipt->transaction_id,
            'plan' => $receipt->paymentPlan ? "Plan #{$receipt->paymentPlan->id}" : '—',
            'status' => $receipt->status,
        ];
    }

    private function planRow(PaymentPlan $plan, float $paid = 0): array
    {
        return [
            'id' => (string) $plan->id,
            'responsible_id' => $plan->responsible_id,
            'responsible' => $plan->responsible?->name ?? '—',
            'student' => $plan->student?->full_name ?? '—',
            'charge_id' => $plan->charge_id,
            'charge_no' => $plan->charge?->charge_no ?? '—',
            'fee' => $plan->charge?->feeType?->name ?? 'Charge',
            'planned_amount' => (float) $plan->planned_amount,
            'paid_amount' => round($paid, 2),
            'remaining' => max(0, round((float) $plan->planned_amount - $paid, 2)),
            'installment_amount' => (float) $plan->installment_amount,
            'installments' => $plan->installments,
            'frequency' => $plan->frequency,
            'start_date' => $plan->start_date?->format('Y-m-d'),
            'status' => $plan->status,
            'notes' => $plan->notes,
        ];
    }

    private function assertResponsibleCharge(Responsible $responsible, Charge $charge): void
    {
        abort_unless((int) $charge->student?->responsible_id === (int) $responsible->id, 422, 'This charge does not belong to the selected responsible person.');
    }

    private function allow(Request $request, string $permission): void
    {
        abort_unless($request->user()->can($permission), 403);
    }
}
