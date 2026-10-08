<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Table `buses` (database/schema.sql). Generated with the schema; add business methods below. */
class Bus extends Model
{
    use SoftDeletes, BelongsToBranch;

    protected $table = 'buses';

    protected $fillable = [
        'branch_id',
        'driver_staff_id',
        'bus_no',
        'plate_no',
        'model',
        'capacity',
        'driver_name',
        'driver_phone',
        'assistant_name',
        'assistant_phone',
        'description',
        'status',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function driverStaff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'driver_staff_id');
    }

    public function students(): HasMany
    {
        return $this->hasMany(Student::class, 'bus_id');
    }
}
