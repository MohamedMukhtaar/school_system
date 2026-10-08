<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `job_titles` (database/schema.sql). Generated with the schema; add business methods below. */
class JobTitle extends Model
{
    use BelongsToBranch;

    protected $table = 'job_titles';

    protected $fillable = [
        'branch_id',
        'title',
        'department',
        'base_salary',
        'description',
    ];

    protected $casts = [
        'base_salary' => 'decimal:2',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function staff(): HasMany
    {
        return $this->hasMany(Staff::class, 'job_id');
    }
}
