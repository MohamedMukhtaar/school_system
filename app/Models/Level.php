<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `levels` (database/schema.sql). Generated with the schema; add business methods below. */
class Level extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'levels';

    protected $fillable = [
        'stage',
        'status',
        'branch_id',
        'code',
        'name',
        'order_no',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function classes(): HasMany
    {
        return $this->hasMany(SchoolClass::class, 'level_id');
    }

    public function feeStructures(): HasMany
    {
        return $this->hasMany(FeeStructure::class, 'level_id');
    }
}
