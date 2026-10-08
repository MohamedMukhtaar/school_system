<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `results` (database/schema.sql). Generated with the schema; add business methods below. */
class Result extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'results';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'exam';

    protected $fillable = [
        'exam_id',
        'student_id',
        'class_id',
        'subject_id',
        'academic_year_id',
        'term_id',
        'marks_obtained',
        'max_marks',
        'grade',
        'points',
        'is_pass',
        'remarks',
        'entered_by',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['percentage'];

    protected $casts = [
        'marks_obtained' => 'decimal:2',
        'max_marks' => 'decimal:2',
        'percentage' => 'decimal:2',
        'points' => 'decimal:2',
        'is_pass' => 'boolean',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function enteredByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'entered_by');
    }

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class, 'exam_id');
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

    /** Grade, points and pass/fail come from the branch grading scale when they are not typed in. */
    protected static function booted(): void
    {
        static::saving(function (Result $result) {
            if (! $result->isDirty(['marks_obtained', 'max_marks']) && $result->grade) {
                return;
            }
            $percent = $result->max_marks > 0 ? round($result->marks_obtained * 100 / $result->max_marks, 2) : 0;
            $exam = Exam::withoutBranchScope()->find($result->exam_id);
            $scaleName = optional(ExamSetting::where('exam_id', $result->exam_id)->first()?->gradingScale)->name ?? 'Standard';
            $band = GradingScale::withoutBranchScope()
                ->where('branch_id', $exam?->branch_id)->where('name', $scaleName)->where('status', 'active')
                ->where('min_percent', '<=', $percent)->orderByDesc('min_percent')->first();
            if ($band) {
                $result->grade = $band->grade;
                $result->points = $band->points;
                $result->is_pass = $band->is_pass;
            }
        });
    }
}
