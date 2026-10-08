<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `exam_invigilators` (database/schema.sql). Generated with the schema; add business methods below. */
class ExamInvigilator extends Model
{
    use BelongsToBranch;

    protected $table = 'exam_invigilators';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'staff';

    protected $fillable = [
        'exam_schedule_id',
        'staff_id',
        'role',
    ];

    public function examSchedule(): BelongsTo
    {
        return $this->belongsTo(ExamSchedule::class, 'exam_schedule_id');
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'staff_id');
    }
}
