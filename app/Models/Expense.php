<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `expenses` (database/schema.sql). Generated with the schema; add business methods below. */
class Expense extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'expenses';

    protected $fillable = [
        'branch_id',
        'account_id',
        'expense_category_id',
        'expense_no',
        'title',
        'amount',
        'expense_date',
        'payment_method',
        'reference_no',
        'description',
        'status',
        'approved_by',
        'created_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'expense_date' => 'date:Y-m-d',
    ];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'account_id');
    }

    public function approvedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function expenseCategory(): BelongsTo
    {
        return $this->belongsTo(ExpenseCategory::class, 'expense_category_id');
    }
}
