<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `fee_structures` (database/schema.sql). Generated with the schema; add business methods below. */
class FeeStructure extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'fee_structures';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'feeType';

    protected $fillable = [
        'frequency',
        'fee_type_id',
        'level_id',
        'class_id',
        'exam_id',
        'academic_year_id',
        'amount',
        'due_date',
        'is_required',
        'status',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['level_key', 'class_key', 'exam_key'];

    protected $casts = [
        'amount' => 'decimal:2',
        'due_date' => 'date:Y-m-d',
        'is_required' => 'boolean',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class, 'exam_id');
    }

    public function feeType(): BelongsTo
    {
        return $this->belongsTo(FeeType::class, 'fee_type_id');
    }

    public function level(): BelongsTo
    {
        return $this->belongsTo(Level::class, 'level_id');
    }

    public function charges(): HasMany
    {
        return $this->hasMany(Charge::class, 'fee_structure_id');
    }
}
