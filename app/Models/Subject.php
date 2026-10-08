<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Table `subjects` (database/schema.sql). Generated with the schema; add business methods below. */
class Subject extends Model
{
    use SoftDeletes, BelongsToBranch, TracksEditor;

    protected $table = 'subjects';

    protected $fillable = [
        'category',
        'weekly_periods',
        'branch_id',
        'code',
        'name',
        'type',
        'credit_hours',
        'status',
    ];

    protected $casts = [
        'credit_hours' => 'decimal:2',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function classSubjects(): HasMany
    {
        return $this->hasMany(ClassSubject::class, 'subject_id');
    }

    public function examSchedules(): HasMany
    {
        return $this->hasMany(ExamSchedule::class, 'subject_id');
    }

    public function results(): HasMany
    {
        return $this->hasMany(Result::class, 'subject_id');
    }

    public function studentAttendance(): HasMany
    {
        return $this->hasMany(StudentAttendance::class, 'subject_id');
    }

    public function syllabus(): HasMany
    {
        return $this->hasMany(Syllabus::class, 'subject_id');
    }

    public function teacherClasses(): HasMany
    {
        return $this->hasMany(TeacherClass::class, 'subject_id');
    }

    public function timetable(): HasMany
    {
        return $this->hasMany(Timetable::class, 'subject_id');
    }
}
