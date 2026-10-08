<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `teacher_classes` (database/schema.sql). Generated with the schema; add business methods below. */
class TeacherClass extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'teacher_classes';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'schoolClass';

    protected $fillable = [
        'weekly_periods',
        'status',
        'staff_id',
        'class_id',
        'subject_id',
        'academic_year_id',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'staff_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }
}
