<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OnlineExamAnswer extends Model
{
    use BelongsToBranch;

    protected static string $branchVia = 'attempt.onlineExam';
    protected $fillable = ['online_exam_attempt_id', 'online_exam_question_id', 'answer', 'is_correct', 'marks_awarded'];
    protected $casts = ['is_correct' => 'boolean', 'marks_awarded' => 'decimal:2'];

    public function attempt(): BelongsTo { return $this->belongsTo(OnlineExamAttempt::class, 'online_exam_attempt_id'); }
    public function question(): BelongsTo { return $this->belongsTo(OnlineExamQuestion::class, 'online_exam_question_id'); }
}
