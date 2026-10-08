<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `payroll_items` (database/schema.sql). Generated with the schema; add business methods below. */
class PayrollItem extends Model
{
    use BelongsToBranch;

    protected $table = 'payroll_items';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'payroll';

    protected $fillable = [
        'payroll_id',
        'item_type',
        'name',
        'amount',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
    ];

    public function payroll(): BelongsTo
    {
        return $this->belongsTo(Payroll::class, 'payroll_id');
    }
}
