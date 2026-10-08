<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `charge_items` (database/schema.sql). Generated with the schema; add business methods below. */
class ChargeItem extends Model
{
    use BelongsToBranch;

    protected $table = 'charge_items';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'charge';

    protected $fillable = [
        'charge_id',
        'description',
        'amount',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
    ];

    public function charge(): BelongsTo
    {
        return $this->belongsTo(Charge::class, 'charge_id');
    }
}
