<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `charges` (database/schema.sql). Generated with the schema; add business methods below. */
class Charge extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'charges';

    protected $fillable = [
        'cancel_reason',
        'charge_no',
        'student_id',
        'branch_id',
        'fee_type_id',
        'fee_structure_id',
        'academic_year_id',
        'term_id',
        'period',
        'amount',
        'discount',
        'discount_note',
        'tax',
        'fine',
        'issue_date',
        'due_date',
        'status',
        'notes',
        'created_by',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['total_amount', 'balance', 'paid_amount'];

    protected $casts = [
        'amount' => 'decimal:2',
        'discount' => 'decimal:2',
        'tax' => 'decimal:2',
        'fine' => 'decimal:2',
        'total_amount' => 'decimal:2',
        'paid_amount' => 'decimal:2',
        'balance' => 'decimal:2',
        'issue_date' => 'date:Y-m-d',
        'due_date' => 'date:Y-m-d',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function feeStructure(): BelongsTo
    {
        return $this->belongsTo(FeeStructure::class, 'fee_structure_id');
    }

    public function feeType(): BelongsTo
    {
        return $this->belongsTo(FeeType::class, 'fee_type_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class, 'term_id');
    }

    public function chargeItems(): HasMany
    {
        return $this->hasMany(ChargeItem::class, 'charge_id');
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(Receipt::class, 'charge_id');
    }

    public function paymentPlans(): HasMany
    {
        return $this->hasMany(PaymentPlan::class, 'charge_id');
    }
}
