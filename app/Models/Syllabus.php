<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `syllabus` (database/schema.sql). Generated with the schema; add business methods below. */
class Syllabus extends Model
{
    use BelongsToBranch;

    protected $table = 'syllabus';

    protected $fillable = [
        'branch_id',
        'subject_id',
        'class_id',
        'academic_year_id',
        'term_id',
        'title',
        'description',
        'file_path',
        'created_by',
        'status',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class, 'term_id');
    }

    public function lessonActivities(): HasMany
    {
        return $this->hasMany(LessonActivity::class, 'syllabus_id');
    }

    public function staffSyllabus(): HasMany
    {
        return $this->hasMany(StaffSyllabus::class, 'syllabus_id');
    }
}
