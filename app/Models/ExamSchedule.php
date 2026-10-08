<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `exam_schedules` (database/schema.sql). Generated with the schema; add business methods below. */
class ExamSchedule extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'exam_schedules';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'exam';

    protected $fillable = [
        'exam_id',
        'class_id',
        'subject_id',
        'room_id',
        'exam_date',
        'start_time',
        'end_time',
        'status',
        'notes',
    ];

    protected $casts = [
        'exam_date' => 'date:Y-m-d',
    ];

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class, 'exam_id');
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class, 'room_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function examInvigilators(): HasMany
    {
        return $this->hasMany(ExamInvigilator::class, 'exam_schedule_id');
    }
}
