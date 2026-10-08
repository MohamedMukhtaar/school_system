<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `account_transfers` (database/schema.sql). Generated with the schema; add business methods below. */
class AccountTransfer extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'account_transfers';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'fromAccount';

    protected $fillable = [
        'status',
        'reversal_reason',
        'from_account_id',
        'to_account_id',
        'amount',
        'transfer_date',
        'reference_no',
        'remarks',
        'created_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'transfer_date' => 'date:Y-m-d',
    ];

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function fromAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'from_account_id');
    }

    public function toAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'to_account_id');
    }
}
