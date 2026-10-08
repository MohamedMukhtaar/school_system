<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Table `exam_registrations` — students registered to sit an exam. */
class ExamRegistration extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'exam_registrations';

    protected static string $branchVia = 'exam';

    protected $fillable = ['exam_id', 'student_id', 'class_id', 'registered_on', 'status'];

    protected $casts = ['registered_on' => 'date:Y-m-d'];

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }
}
