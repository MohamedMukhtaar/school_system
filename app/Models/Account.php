<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `accounts` (database/schema.sql). Generated with the schema; add business methods below. */
class Account extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'accounts';

    protected $fillable = [
        'institution',
        'provider',
        'branch_id',
        'account_name',
        'account_type',
        'account_no',
        'opening_balance',
        'status',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['current_balance'];

    protected $casts = [
        'opening_balance' => 'decimal:2',
        'current_balance' => 'decimal:2',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(Expense::class, 'account_id');
    }

    public function otherIncome(): HasMany
    {
        return $this->hasMany(OtherIncome::class, 'account_id');
    }

    public function payroll(): HasMany
    {
        return $this->hasMany(Payroll::class, 'account_id');
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(Receipt::class, 'account_id');
    }

    /** Recompute `current_balance` from all active ledger transactions (works with or without DB triggers). */
    public static function recalculateBalances(?int ...$ids): void
    {
        $ids = array_values(array_unique(array_filter($ids)));
        $accounts = $ids ? static::withoutBranchScope()->whereIn('id', $ids)->get() : static::query()->get();
        foreach ($accounts as $account) {
            $id = $account->id;
            $in = (float) $account->opening_balance
                + (float) Receipt::withoutBranchScope()->where('account_id', $id)->where('status', 'active')->sum('amount_paid')
                + (float) OtherIncome::withoutBranchScope()->where('account_id', $id)->where('status', 'active')->sum('amount')
                + (float) AccountTransfer::withoutBranchScope()->where('to_account_id', $id)->where('status', 'active')->sum('amount');
            $out = (float) AccountTransfer::withoutBranchScope()->where('from_account_id', $id)->where('status', 'active')->sum('amount')
                + (float) Expense::withoutBranchScope()->where('account_id', $id)->where('status', 'approved')->sum('amount')
                + (float) ExpensePayment::withoutBranchScope()->where('account_id', $id)->where('status', 'paid')->sum('amount')
                + (float) Payroll::withoutBranchScope()->where('account_id', $id)->where('status', 'paid')->sum('net_salary');
            $account->forceFill(['current_balance' => round($in - $out, 2)])->saveQuietly();
        }
    }
}
