<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Table `expense_payments` — money paid out against an approved expense. */
class ExpensePayment extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'expense_payments';

    protected $fillable = ['branch_id', 'payment_no', 'expense_id', 'payee', 'amount', 'payment_date', 'method', 'account_id', 'reference_no', 'status', 'created_by'];

    protected $casts = ['amount' => 'decimal:2', 'payment_date' => 'date:Y-m-d'];

    public function expense(): BelongsTo
    {
        return $this->belongsTo(Expense::class);
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }
}
