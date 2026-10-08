<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Table `graduations` — a class graduated in an academic year (can be undone). */
class Graduation extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'graduations';

    protected $fillable = ['branch_id', 'class_id', 'academic_year_id', 'graduated_on', 'student_count', 'student_ids', 'created_by'];

    protected $casts = ['student_ids' => 'array', 'graduated_on' => 'date:Y-m-d'];

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
