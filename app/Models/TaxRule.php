<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `tax_rules` (database/schema.sql). Generated with the schema; add business methods below. */
class TaxRule extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'tax_rules';

    protected $fillable = [
        'branch_id',
        'name',
        'rate',
        'mode',
        'applies_to',
        'status',
    ];

    protected $casts = [
        'rate' => 'decimal:2',
        'applies_to' => 'array',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }
}
