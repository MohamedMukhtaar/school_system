<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `fee_types` (database/schema.sql). Generated with the schema; add business methods below. */
class FeeType extends Model
{
    use BelongsToBranch;

    protected $table = 'fee_types';

    protected $fillable = [
        'branch_id',
        'name',
        'applies_to',
        'description',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function charges(): HasMany
    {
        return $this->hasMany(Charge::class, 'fee_type_id');
    }

    public function feeStructures(): HasMany
    {
        return $this->hasMany(FeeStructure::class, 'fee_type_id');
    }
}
