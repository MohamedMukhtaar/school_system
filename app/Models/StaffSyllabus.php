<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `staff_syllabus` (database/schema.sql). Generated with the schema; add business methods below. */
class StaffSyllabus extends Model
{
    use BelongsToBranch;

    protected $table = 'staff_syllabus';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'staff';

    protected $fillable = [
        'staff_id',
        'syllabus_id',
        'progress_percent',
        'status',
    ];

    protected $casts = [
        'progress_percent' => 'decimal:2',
    ];

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'staff_id');
    }

    public function syllabus(): BelongsTo
    {
        return $this->belongsTo(Syllabus::class, 'syllabus_id');
    }
}
