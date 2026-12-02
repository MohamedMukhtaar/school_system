<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `receipts` (database/schema.sql). Generated with the schema; add business methods below. */
class Receipt extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'receipts';

    protected $fillable = [
        'cancel_reason',
        'receipt_no',
        'charge_id',
        'student_id',
        'responsible_id',
        'payment_plan_id',
        'branch_id',
        'account_id',
        'amount_paid',
        'payment_date',
        'method',
        'transaction_id',
        'remarks',
        'status',
        'received_by',
    ];

    protected $casts = [
        'amount_paid' => 'decimal:2',
        'payment_date' => 'date:Y-m-d',
    ];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'account_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function charge(): BelongsTo
    {
        return $this->belongsTo(Charge::class, 'charge_id');
    }

    public function receivedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    public function responsible(): BelongsTo
    {
        return $this->belongsTo(Responsible::class, 'responsible_id');
    }

    public function paymentPlan(): BelongsTo
    {
        return $this->belongsTo(PaymentPlan::class, 'payment_plan_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
