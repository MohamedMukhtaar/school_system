<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `terms` (database/schema.sql). Generated with the schema; add business methods below. */
class Term extends Model
{
    use BelongsToBranch;

    protected $table = 'terms';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'academicYear';

    protected $fillable = [
        'academic_year_id',
        'name',
        'start_date',
        'end_date',
        'is_current',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['current_year_key'];

    protected $casts = [
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
        'is_current' => 'boolean',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function charges(): HasMany
    {
        return $this->hasMany(Charge::class, 'term_id');
    }

    public function exams(): HasMany
    {
        return $this->hasMany(Exam::class, 'term_id');
    }

    public function reportCards(): HasMany
    {
        return $this->hasMany(ReportCard::class, 'term_id');
    }

    public function results(): HasMany
    {
        return $this->hasMany(Result::class, 'term_id');
    }

    public function studentAttendance(): HasMany
    {
        return $this->hasMany(StudentAttendance::class, 'term_id');
    }

    public function syllabus(): HasMany
    {
        return $this->hasMany(Syllabus::class, 'term_id');
    }

    public function timetable(): HasMany
    {
        return $this->hasMany(Timetable::class, 'term_id');
    }

    protected static function booted(): void
    {
        static::saving(function (Term $term) {
            if ($term->is_current && $term->isDirty('is_current')) {
                static::withoutBranchScope()->where('academic_year_id', $term->academic_year_id)->where('is_current', true)
                    ->when($term->exists, fn ($query) => $query->where('id', '!=', $term->id))
                    ->update(['is_current' => false]);
            }
        });
    }
}
