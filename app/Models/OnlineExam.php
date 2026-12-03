<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OnlineExam extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $fillable = [
        'branch_id', 'exam_id', 'class_id', 'subject_id', 'staff_id', 'title', 'instructions',
        'opens_at', 'closes_at', 'duration_minutes', 'total_marks', 'pass_marks', 'status',
        'show_result', 'created_by',
    ];

    protected $casts = [
        'opens_at' => 'datetime',
        'closes_at' => 'datetime',
        'total_marks' => 'decimal:2',
        'pass_marks' => 'decimal:2',
        'show_result' => 'boolean',
    ];

    public function branch(): BelongsTo { return $this->belongsTo(Branch::class); }
    public function exam(): BelongsTo { return $this->belongsTo(Exam::class); }
    public function schoolClass(): BelongsTo { return $this->belongsTo(SchoolClass::class, 'class_id'); }
    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }
    public function staff(): BelongsTo { return $this->belongsTo(Staff::class); }
    public function createdByUser(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function questions(): HasMany { return $this->hasMany(OnlineExamQuestion::class); }
    public function attempts(): HasMany { return $this->hasMany(OnlineExamAttempt::class); }
}
