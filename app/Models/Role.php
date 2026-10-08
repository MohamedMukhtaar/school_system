<?php

namespace App\Models;

use Spatie\Permission\Models\Role as SpatieRole;
use Illuminate\Database\Eloquent\SoftDeletes;

class Role extends SpatieRole
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'guard_name',
    ];

    /** Who created the role (from the activity log) — shown in the "User" column of Roles. */
    protected $appends = ['created_by_name'];

    public function getCreatedByNameAttribute(): string
    {
        $activity = \Spatie\Activitylog\Models\Activity::where('subject_type', static::class)->where('subject_id', $this->id)
            ->whereIn('event', ['created'])->with('causer:id,name')->oldest('id')->first();
        return $activity?->causer?->name ?? 'System';
    }

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'deleted_at' => 'datetime',
    ];
}
