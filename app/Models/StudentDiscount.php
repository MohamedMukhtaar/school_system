<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `student_discounts` (database/schema.sql). Generated with the schema; add business methods below. */
class StudentDiscount extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'student_discounts';

    /** Branch is taken from this relation (the table has no branch_id). */
    protected static string $branchVia = 'student';

    protected $fillable = [
        'student_id',
        'discount_scheme_id',
        'mode',
        'value',
        'applies_to',
        'start_date',
        'end_date',
        'linked_staff_id',
        'note',
        'status',
        'assigned_by',
        'ended_by',
        'ended_at',
    ];

    protected $casts = [
        'value' => 'decimal:2',
        'applies_to' => 'array',
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
        'ended_at' => 'datetime',
    ];

    public function assignedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function discountScheme(): BelongsTo
    {
        return $this->belongsTo(DiscountScheme::class, 'discount_scheme_id');
    }

    public function endedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'ended_by');
    }

    public function linkedStaff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'linked_staff_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
