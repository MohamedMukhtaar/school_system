<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `student_attendance` (database/schema.sql). Generated with the schema; add business methods below. */
class StudentAttendance extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'student_attendance';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'student';

    protected $fillable = [
        'student_id',
        'class_id',
        'subject_id',
        'staff_id',
        'academic_year_id',
        'term_id',
        'attendance_date',
        'period_no',
        'status',
        'remarks',
        'recorded_by',
    ];

    protected $casts = [
        'attendance_date' => 'date:Y-m-d',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function recordedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'staff_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class, 'term_id');
    }
}
