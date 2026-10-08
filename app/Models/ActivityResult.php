<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `activity_results` (database/schema.sql). Generated with the schema; add business methods below. */
class ActivityResult extends Model
{
    use BelongsToBranch;

    protected $table = 'activity_results';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'student';

    protected $fillable = [
        'activity_id',
        'student_id',
        'marks',
        'grade',
        'remarks',
    ];

    protected $casts = [
        'marks' => 'decimal:2',
    ];

    public function activity(): BelongsTo
    {
        return $this->belongsTo(LessonActivity::class, 'activity_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
