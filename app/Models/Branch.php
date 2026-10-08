<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Table `branches` (database/schema.sql). Generated with the schema; add business methods below. */
class Branch extends Model
{
    use SoftDeletes, TracksEditor;

    protected $table = 'branches';

    protected $fillable = [
        'organization_id',
        'name',
        'code',
        'phone',
        'email',
        'address_id',
        'manager_staff_id',
        'status',
    ];

    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class, 'address_id');
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'organization_id');
    }

    public function managerStaff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'manager_staff_id');
    }

    public function academicYears(): HasMany
    {
        return $this->hasMany(AcademicYear::class, 'branch_id');
    }

    public function accounts(): HasMany
    {
        return $this->hasMany(Account::class, 'branch_id');
    }

    public function branchSettings(): HasMany
    {
        return $this->hasMany(BranchSetting::class, 'branch_id');
    }

    public function buses(): HasMany
    {
        return $this->hasMany(Bus::class, 'branch_id');
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class, 'branch_id');
    }

    public function charges(): HasMany
    {
        return $this->hasMany(Charge::class, 'branch_id');
    }

    public function classes(): HasMany
    {
        return $this->hasMany(SchoolClass::class, 'branch_id');
    }

    public function discountSchemes(): HasMany
    {
        return $this->hasMany(DiscountScheme::class, 'branch_id');
    }

    public function exams(): HasMany
    {
        return $this->hasMany(Exam::class, 'branch_id');
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(Expense::class, 'branch_id');
    }

    public function expenseCategories(): HasMany
    {
        return $this->hasMany(ExpenseCategory::class, 'branch_id');
    }

    public function feeTypes(): HasMany
    {
        return $this->hasMany(FeeType::class, 'branch_id');
    }

    public function gradingScales(): HasMany
    {
        return $this->hasMany(GradingScale::class, 'branch_id');
    }

    public function jobTitles(): HasMany
    {
        return $this->hasMany(JobTitle::class, 'branch_id');
    }

    public function levels(): HasMany
    {
        return $this->hasMany(Level::class, 'branch_id');
    }

    public function messageLogs(): HasMany
    {
        return $this->hasMany(MessageLog::class, 'branch_id');
    }

    public function otherIncome(): HasMany
    {
        return $this->hasMany(OtherIncome::class, 'branch_id');
    }

    public function payroll(): HasMany
    {
        return $this->hasMany(Payroll::class, 'branch_id');
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(Receipt::class, 'branch_id');
    }

    public function responsibles(): HasMany
    {
        return $this->hasMany(Responsible::class, 'branch_id');
    }

    public function rooms(): HasMany
    {
        return $this->hasMany(Room::class, 'branch_id');
    }

    public function staff(): HasMany
    {
        return $this->hasMany(Staff::class, 'branch_id');
    }

    public function staffAttendance(): HasMany
    {
        return $this->hasMany(StaffAttendance::class, 'branch_id');
    }

    public function students(): HasMany
    {
        return $this->hasMany(Student::class, 'branch_id');
    }

    public function subjects(): HasMany
    {
        return $this->hasMany(Subject::class, 'branch_id');
    }

    public function syllabus(): HasMany
    {
        return $this->hasMany(Syllabus::class, 'branch_id');
    }

    public function taxRules(): HasMany
    {
        return $this->hasMany(TaxRule::class, 'branch_id');
    }

    public function timetable(): HasMany
    {
        return $this->hasMany(Timetable::class, 'branch_id');
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'user_branch')->withPivot(['role_id', 'is_primary', 'joined_at'])->withTimestamps();
    }

    public function currentAcademicYear(): HasOne
    {
        return $this->hasOne(AcademicYear::class)->where('is_current', true);
    }
}
