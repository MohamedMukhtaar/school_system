<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `class_subjects` (database/schema.sql). Generated with the schema; add business methods below. */
class ClassSubject extends Model
{
    use BelongsToBranch;

    protected $table = 'class_subjects';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'schoolClass';

    protected $fillable = [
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

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }
}
