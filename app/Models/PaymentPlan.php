<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A guardian's agreement to settle the remaining balance of one student charge in instalments. */
class PaymentPlan extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $fillable = [
        'branch_id',
        'responsible_id',
        'student_id',
        'charge_id',
        'planned_amount',
        'installment_amount',
        'installments',
        'frequency',
        'start_date',
        'status',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'planned_amount' => 'decimal:2',
        'installment_amount' => 'decimal:2',
        'start_date' => 'date:Y-m-d',
    ];

    public function branch(): BelongsTo { return $this->belongsTo(Branch::class); }
    public function responsible(): BelongsTo { return $this->belongsTo(Responsible::class); }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function charge(): BelongsTo { return $this->belongsTo(Charge::class); }
    public function createdByUser(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function receipts(): HasMany { return $this->hasMany(Receipt::class); }
}
