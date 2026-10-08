<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `lesson_activities` (database/schema.sql). Generated with the schema; add business methods below. */
class LessonActivity extends Model
{
    use BelongsToBranch;

    protected $table = 'lesson_activities';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'syllabus';

    protected $fillable = [
        'syllabus_id',
        'staff_id',
        'title',
        'description',
        'activity_date',
        'max_marks',
    ];

    protected $casts = [
        'activity_date' => 'date:Y-m-d',
        'max_marks' => 'decimal:2',
    ];

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'staff_id');
    }

    public function syllabus(): BelongsTo
    {
        return $this->belongsTo(Syllabus::class, 'syllabus_id');
    }

    public function activityResults(): HasMany
    {
        return $this->hasMany(ActivityResult::class, 'activity_id');
    }
}
