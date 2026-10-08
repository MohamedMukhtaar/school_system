<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `grading_scales` (database/schema.sql). Generated with the schema; add business methods below. */
class GradingScale extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'grading_scales';

    protected $fillable = [
        'branch_id',
        'name',
        'grade',
        'min_percent',
        'max_percent',
        'points',
        'remarks',
        'is_pass',
        'order_no',
        'status',
    ];

    protected $casts = [
        'min_percent' => 'decimal:2',
        'max_percent' => 'decimal:2',
        'points' => 'decimal:2',
        'is_pass' => 'boolean',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function examSettings(): HasMany
    {
        return $this->hasMany(ExamSetting::class, 'grading_scale_id');
    }
}
