<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `academic_years` (database/schema.sql). Generated with the schema; add business methods below. */
class AcademicYear extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'academic_years';

    protected $fillable = [
        'branch_id',
        'name',
        'start_date',
        'end_date',
        'is_current',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['current_branch_key'];

    protected $casts = [
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
        'is_current' => 'boolean',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class, 'academic_year_id');
    }

    public function charges(): HasMany
    {
        return $this->hasMany(Charge::class, 'academic_year_id');
    }

    public function classes(): HasMany
    {
        return $this->hasMany(SchoolClass::class, 'academic_year_id');
    }

    public function classFormMasters(): HasMany
    {
        return $this->hasMany(ClassFormMaster::class, 'academic_year_id');
    }

    public function classLeaders(): HasMany
    {
        return $this->hasMany(ClassLeader::class, 'academic_year_id');
    }

    public function classSubjects(): HasMany
    {
        return $this->hasMany(ClassSubject::class, 'academic_year_id');
    }

    public function exams(): HasMany
    {
        return $this->hasMany(Exam::class, 'academic_year_id');
    }

    public function feeStructures(): HasMany
    {
        return $this->hasMany(FeeStructure::class, 'academic_year_id');
    }

    public function reportCards(): HasMany
    {
        return $this->hasMany(ReportCard::class, 'academic_year_id');
    }

    public function results(): HasMany
    {
        return $this->hasMany(Result::class, 'academic_year_id');
    }

    public function studentAttendance(): HasMany
    {
        return $this->hasMany(StudentAttendance::class, 'academic_year_id');
    }

    public function studentEnrollments(): HasMany
    {
        return $this->hasMany(StudentEnrollment::class, 'academic_year_id');
    }

    public function syllabus(): HasMany
    {
        return $this->hasMany(Syllabus::class, 'academic_year_id');
    }

    public function teacherClasses(): HasMany
    {
        return $this->hasMany(TeacherClass::class, 'academic_year_id');
    }

    public function terms(): HasMany
    {
        return $this->hasMany(Term::class, 'academic_year_id');
    }

    public function timetable(): HasMany
    {
        return $this->hasMany(Timetable::class, 'academic_year_id');
    }

    /** Make this the only current year of its branch. */
    public function makeCurrent(): void
    {
        $this->update(['is_current' => true]);
    }

    /**
     * One current (active) year per branch: making a year active closes the previous one.
     * A new year gets its terms (Term 1 … Term N) spread evenly over its dates.
     */
    protected static function booted(): void
    {
        static::saving(function (AcademicYear $year) {
            if ($year->is_current && $year->isDirty('is_current')) {
                static::withoutBranchScope()->where('branch_id', $year->branch_id)->where('is_current', true)
                    ->when($year->exists, fn ($q) => $q->where('id', '!=', $year->id))
                    ->update(['is_current' => false]);
            }
        });
    }
}
