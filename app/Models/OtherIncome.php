<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `other_income` (database/schema.sql). Generated with the schema; add business methods below. */
class OtherIncome extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'other_income';

    protected $fillable = [
        'status',
        'cancel_reason',
        'branch_id',
        'account_id',
        'source',
        'amount',
        'income_date',
        'reference_no',
        'description',
        'created_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'income_date' => 'date:Y-m-d',
    ];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'account_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
