<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `exam_settings` (database/schema.sql). Generated with the schema; add business methods below. */
class ExamSetting extends Model
{
    use BelongsToBranch;

    protected $table = 'exam_settings';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'exam';

    protected $fillable = [
        'exam_id',
        'max_mark',
        'pass_mark',
        'weight_percent',
        'grading_scale_id',
    ];

    protected $casts = [
        'max_mark' => 'decimal:2',
        'pass_mark' => 'decimal:2',
        'weight_percent' => 'decimal:2',
    ];

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class, 'exam_id');
    }

    public function gradingScale(): BelongsTo
    {
        return $this->belongsTo(GradingScale::class, 'grading_scale_id');
    }
}
