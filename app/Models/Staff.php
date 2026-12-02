<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Table `staff` (database/schema.sql). Generated with the schema; add business methods below. */
class Staff extends Model
{
    use SoftDeletes, BelongsToBranch, TracksEditor;

    protected $table = 'staff';

    protected $fillable = [
        'designation',
        'main_subject',
        'qualification',
        'max_periods',
        'status_reason',
        'status_date',
        'branch_id',
        'user_id',
        'job_id',
        'address_id',
        'staff_no',
        'staff_type',
        'first_name',
        'last_name',
        'gender',
        'dob',
        'pob',
        'phone',
        'email',
        'photo',
        'joining_date',
        'salary',
        'status',
    ];

    protected $casts = [
        'dob' => 'date:Y-m-d',
        'joining_date' => 'date:Y-m-d',
        'salary' => 'decimal:2',
    ];

    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class, 'address_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function jobTitle(): BelongsTo
    {
        return $this->belongsTo(JobTitle::class, 'job_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function classFormMasters(): HasMany
    {
        return $this->hasMany(ClassFormMaster::class, 'staff_id');
    }

    public function examInvigilators(): HasMany
    {
        return $this->hasMany(ExamInvigilator::class, 'staff_id');
    }

    public function lessonActivities(): HasMany
    {
        return $this->hasMany(LessonActivity::class, 'staff_id');
    }

    public function payroll(): HasMany
    {
        return $this->hasMany(Payroll::class, 'staff_id');
    }

    public function staffAttendance(): HasMany
    {
        return $this->hasMany(StaffAttendance::class, 'staff_id');
    }

    public function staffLeaves(): HasMany
    {
        return $this->hasMany(StaffLeave::class, 'staff_id');
    }

    public function staffSchedules(): HasMany
    {
        return $this->hasMany(StaffSchedule::class, 'staff_id');
    }

    public function staffSyllabus(): HasMany
    {
        return $this->hasMany(StaffSyllabus::class, 'staff_id');
    }

    public function studentAttendance(): HasMany
    {
        return $this->hasMany(StudentAttendance::class, 'staff_id');
    }

    public function teacherClasses(): HasMany
    {
        return $this->hasMany(TeacherClass::class, 'staff_id');
    }

    public function onlineExams(): HasMany
    {
        return $this->hasMany(OnlineExam::class, 'staff_id');
    }

    public function timetable(): HasMany
    {
        return $this->hasMany(Timetable::class, 'staff_id');
    }

    protected $appends = ['full_name'];

    public function getFullNameAttribute(): string
    {
        return trim($this->first_name . ' ' . $this->last_name);
    }
}
