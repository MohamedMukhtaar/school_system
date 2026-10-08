<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `staff_attendance` (database/schema.sql). Generated with the schema; add business methods below. */
class StaffAttendance extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'staff_attendance';

    protected $fillable = [
        'staff_id',
        'branch_id',
        'attendance_date',
        'check_in',
        'check_out',
        'status',
        'late_minutes',
        'remarks',
    ];

    protected $casts = [
        'attendance_date' => 'date:Y-m-d',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'staff_id');
    }
}
