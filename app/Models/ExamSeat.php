<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Table `exam_seating`: the room and seat of a student for one exam. */
class ExamSeat extends Model
{
    use BelongsToBranch;

    protected $table = 'exam_seating';
    protected static string $branchVia = 'exam';

    protected $fillable = ['exam_id', 'student_id', 'class_id', 'room_id', 'seat_no'];

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class, 'exam_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class, 'room_id');
    }
}
