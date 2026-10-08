<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `payroll` (database/schema.sql). Generated with the schema; add business methods below. */
class Payroll extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'payroll';

    protected $fillable = [
        'payment_method',
        'branch_id',
        'staff_id',
        'payroll_no',
        'month',
        'year',
        'basic_salary',
        'allowances',
        'deductions',
        'payment_date',
        'account_id',
        'status',
        'remarks',
    ];

    /** Computed by the database (generated columns / triggers) — read only. */
    public const COMPUTED = ['net_salary'];

    protected $casts = [
        'basic_salary' => 'decimal:2',
        'allowances' => 'decimal:2',
        'deductions' => 'decimal:2',
        'net_salary' => 'decimal:2',
        'payment_date' => 'date:Y-m-d',
    ];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'account_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'staff_id');
    }

    public function payrollItems(): HasMany
    {
        return $this->hasMany(PayrollItem::class, 'payroll_id');
    }
}
