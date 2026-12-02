<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Relations\HasOne;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Table `students` (database/schema.sql). Generated with the schema; add business methods below. */
class Student extends Model
{
    use SoftDeletes, BelongsToBranch, TracksEditor;

    protected $table = 'students';

    protected $fillable = [
        'status_reason',
        'status_date',
        'branch_id',
        'user_id',
        'address_id',
        'responsible_id',
        'bus_id',
        'admission_no',
        'first_name',
        'last_name',
        'gender',
        'dob',
        'pob',
        'blood_group',
        'phone',
        'photo',
        'mother_name',
        'mother_phone',
        'bus_fee',
        'admission_date',
        'admission_type',
        'previous_school',
        'has_disability',
        'disability_details',
        'student_category',
        'status',
    ];

    protected $casts = [
        'dob' => 'date:Y-m-d',
        'bus_fee' => 'decimal:2',
        'admission_date' => 'date:Y-m-d',
        'has_disability' => 'boolean',
    ];

    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class, 'address_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function bus(): BelongsTo
    {
        return $this->belongsTo(Bus::class, 'bus_id');
    }

    public function responsible(): BelongsTo
    {
        return $this->belongsTo(Responsible::class, 'responsible_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function activityResults(): HasMany
    {
        return $this->hasMany(ActivityResult::class, 'student_id');
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class, 'student_id');
    }

    public function charges(): HasMany
    {
        return $this->hasMany(Charge::class, 'student_id');
    }

    public function classLeaders(): HasMany
    {
        return $this->hasMany(ClassLeader::class, 'student_id');
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(Receipt::class, 'student_id');
    }

    public function paymentPlans(): HasMany
    {
        return $this->hasMany(PaymentPlan::class, 'student_id');
    }

    public function onlineExamAttempts(): HasMany
    {
        return $this->hasMany(OnlineExamAttempt::class, 'student_id');
    }

    public function reportCards(): HasMany
    {
        return $this->hasMany(ReportCard::class, 'student_id');
    }

    public function results(): HasMany
    {
        return $this->hasMany(Result::class, 'student_id');
    }

    public function studentAttendance(): HasMany
    {
        return $this->hasMany(StudentAttendance::class, 'student_id');
    }

    public function studentDiscounts(): HasMany
    {
        return $this->hasMany(StudentDiscount::class, 'student_id');
    }

    public function studentEnrollments(): HasMany
    {
        return $this->hasMany(StudentEnrollment::class, 'student_id');
    }

    public function studentTransfers(): HasMany
    {
        return $this->hasMany(StudentTransfer::class, 'student_id');
    }

    protected $appends = ['full_name'];

    public function getFullNameAttribute(): string
    {
        return trim($this->first_name . ' ' . $this->last_name);
    }

    /** Enrollment for the current academic year of the student's branch. */
    /**
     * The student's class now: the enrollment of the current academic year (or the latest one before it).
     * A promotion into next year does not move the student until that year is made current.
     */
    public function currentEnrollment(): HasOne
    {
        return $this->hasOne(StudentEnrollment::class)->ofMany(['academic_year_id' => 'max'], function ($query) {
            $start = AcademicYear::query()->where('is_current', true)->value('start_date');
            if ($start) {
                $query->whereIn('student_enrollments.academic_year_id', AcademicYear::query()->where('start_date', '<=', $start)->select('id'));
            }
        });
    }
}
