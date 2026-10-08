<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `report_cards` (database/schema.sql). Generated with the schema; add business methods below. */
class ReportCard extends Model
{
    use BelongsToBranch;

    protected $table = 'report_cards';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'student';

    protected $fillable = [
        'student_id',
        'class_id',
        'academic_year_id',
        'term_id',
        'total_marks',
        'total_max',
        'average_percent',
        'total_points',
        'gpa',
        'overall_grade',
        'rank_in_class',
        'total_students',
        'teacher_remarks',
        'principal_remarks',
        'status',
        'published_at',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['term_key'];

    protected $casts = [
        'total_marks' => 'decimal:2',
        'total_max' => 'decimal:2',
        'average_percent' => 'decimal:2',
        'total_points' => 'decimal:2',
        'gpa' => 'decimal:2',
        'published_at' => 'datetime',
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

    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class, 'term_id');
    }
}
