<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `class_form_masters` (database/schema.sql). Generated with the schema; add business methods below. */
class ClassFormMaster extends Model
{
    use BelongsToBranch;

    protected $table = 'class_form_masters';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'schoolClass';

    protected $fillable = [
        'class_id',
        'staff_id',
        'academic_year_id',
        'role',
        'assigned_date',
        'status',
    ];

    protected $casts = [
        'assigned_date' => 'date:Y-m-d',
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
}
