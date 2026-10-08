<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `student_enrollments` (database/schema.sql). Generated with the schema; add business methods below. */
class StudentEnrollment extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'student_enrollments';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'schoolClass';

    protected $fillable = [
        'student_id',
        'class_id',
        'academic_year_id',
        'roll_no',
        'enrolled_date',
        'status',
    ];

    protected $casts = [
        'enrolled_date' => 'date:Y-m-d',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
