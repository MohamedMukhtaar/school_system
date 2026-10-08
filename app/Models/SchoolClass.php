<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Table `classes` (database/schema.sql). Generated with the schema; add business methods below. */
class SchoolClass extends Model
{
    use SoftDeletes, BelongsToBranch, TracksEditor;

    protected $table = 'classes';

    protected $fillable = [
        'section',
        'room_id',
        'shift_id',
        'branch_id',
        'level_id',
        'academic_year_id',
        'name',
        'code',
        'order_no',
        'capacity',
        'status',
        'description',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['current_count'];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function level(): BelongsTo
    {
        return $this->belongsTo(Level::class, 'level_id');
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class, 'class_id');
    }

    public function classFormMasters(): HasMany
    {
        return $this->hasMany(ClassFormMaster::class, 'class_id');
    }

    public function classLeaders(): HasMany
    {
        return $this->hasMany(ClassLeader::class, 'class_id');
    }

    public function classSubjects(): HasMany
    {
        return $this->hasMany(ClassSubject::class, 'class_id');
    }

    public function examSchedules(): HasMany
    {
        return $this->hasMany(ExamSchedule::class, 'class_id');
    }

    public function feeStructures(): HasMany
    {
        return $this->hasMany(FeeStructure::class, 'class_id');
    }

    public function reportCards(): HasMany
    {
        return $this->hasMany(ReportCard::class, 'class_id');
    }

    public function results(): HasMany
    {
        return $this->hasMany(Result::class, 'class_id');
    }

    public function studentAttendance(): HasMany
    {
        return $this->hasMany(StudentAttendance::class, 'class_id');
    }

    public function studentEnrollments(): HasMany
    {
        return $this->hasMany(StudentEnrollment::class, 'class_id');
    }

    public function syllabus(): HasMany
    {
        return $this->hasMany(Syllabus::class, 'class_id');
    }

    public function teacherClasses(): HasMany
    {
        return $this->hasMany(TeacherClass::class, 'class_id');
    }

    public function timetable(): HasMany
    {
        return $this->hasMany(Timetable::class, 'class_id');
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function shift(): BelongsTo
    {
        return $this->belongsTo(Shift::class);
    }
}
