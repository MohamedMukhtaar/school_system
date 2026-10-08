<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `staff_schedules` (database/schema.sql). Generated with the schema; add business methods below. */
class StaffSchedule extends Model
{
    use BelongsToBranch;

    protected $table = 'staff_schedules';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'staff';

    protected $fillable = [
        'staff_id',
        'day_of_week',
        'check_in_time',
        'check_out_time',
        'break_start',
        'break_end',
        'effective_from',
        'effective_to',
        'status',
    ];

    protected $casts = [
        'effective_from' => 'date:Y-m-d',
        'effective_to' => 'date:Y-m-d',
    ];

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'staff_id');
    }
}
