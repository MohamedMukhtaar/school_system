<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Table `rooms` (database/schema.sql). Generated with the schema; add business methods below. */
class Room extends Model
{
    use SoftDeletes, BelongsToBranch, TracksEditor;

    protected $table = 'rooms';

    protected $fillable = [
        'branch_id',
        'name',
        'type',
        'capacity',
        'status',
        'notes',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function examSchedules(): HasMany
    {
        return $this->hasMany(ExamSchedule::class, 'room_id');
    }

    public function timetable(): HasMany
    {
        return $this->hasMany(Timetable::class, 'room_id');
    }
}
