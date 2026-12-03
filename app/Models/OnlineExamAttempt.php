<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OnlineExamAttempt extends Model
{
    use BelongsToBranch;

    protected static string $branchVia = 'onlineExam';
    protected $fillable = ['online_exam_id', 'student_id', 'status', 'started_at', 'submitted_at', 'score', 'total_marks', 'percentage', 'result_id'];
    protected $casts = ['started_at' => 'datetime', 'submitted_at' => 'datetime', 'score' => 'decimal:2', 'total_marks' => 'decimal:2', 'percentage' => 'decimal:2'];

    public function onlineExam(): BelongsTo { return $this->belongsTo(OnlineExam::class); }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function result(): BelongsTo { return $this->belongsTo(Result::class); }
    public function answers(): HasMany { return $this->hasMany(OnlineExamAnswer::class); }
}
