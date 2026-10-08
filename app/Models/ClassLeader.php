<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `class_leaders` (database/schema.sql). Generated with the schema; add business methods below. */
class ClassLeader extends Model
{
    use BelongsToBranch;

    protected $table = 'class_leaders';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'schoolClass';

    protected $fillable = [
        'class_id',
        'student_id',
        'academic_year_id',
        'role',
        'appointed_date',
        'end_date',
        'status',
        'remarks',
    ];

    protected $casts = [
        'appointed_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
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
