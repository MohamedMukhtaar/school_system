<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `transfers` (database/schema.sql). Generated with the schema; add business methods below. */
class StudentTransfer extends Model
{
    use BelongsToBranch;

    protected $table = 'transfers';

    /** A source branch keeps transfer history after the student has moved to another branch. */
    protected static array $branchVia = ['student', 'fromBranch'];

    protected $fillable = [
        'transfer_type',
        'student_id',
        'from_branch_id',
        'to_branch_id',
        'from_class_id',
        'to_class_id',
        'from_academic_year_id',
        'to_academic_year_id',
        'transfer_date',
        'reason',
        'approved_by',
        'status',
    ];

    protected $casts = [
        'transfer_date' => 'date:Y-m-d',
    ];

    public function approvedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function fromAcademicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'from_academic_year_id')->withoutGlobalScope('branch');
    }

    public function fromBranch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'from_branch_id');
    }

    public function fromClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'from_class_id')->withoutGlobalScope('branch');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id')->withoutGlobalScope('branch');
    }

    public function toAcademicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'to_academic_year_id')->withoutGlobalScope('branch');
    }

    public function toBranch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'to_branch_id');
    }

    public function toClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'to_class_id')->withoutGlobalScope('branch');
    }
}
