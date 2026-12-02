<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OnlineExamQuestion extends Model
{
    use BelongsToBranch;

    protected static string $branchVia = 'onlineExam';
    protected $fillable = ['online_exam_id', 'question', 'type', 'options', 'correct_answer', 'marks', 'sort_order'];
    protected $casts = ['options' => 'array', 'marks' => 'decimal:2'];

    public function onlineExam(): BelongsTo { return $this->belongsTo(OnlineExam::class); }
    public function answers(): HasMany { return $this->hasMany(OnlineExamAnswer::class); }
}
