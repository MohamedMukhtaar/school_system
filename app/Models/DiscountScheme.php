<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `discount_schemes` (database/schema.sql). Generated with the schema; add business methods below. */
class DiscountScheme extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'discount_schemes';

    protected $fillable = [
        'branch_id',
        'code',
        'name',
        'type',
        'mode',
        'value',
        'applies_to',
        'status',
    ];

    protected $casts = [
        'value' => 'decimal:2',
        'applies_to' => 'array',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function studentDiscounts(): HasMany
    {
        return $this->hasMany(StudentDiscount::class, 'discount_scheme_id');
    }
}
