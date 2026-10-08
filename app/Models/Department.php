<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Table `departments` — academic and administrative departments. */
class Department extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'departments';

    protected $fillable = ['branch_id', 'name', 'type', 'head_staff_id', 'location', 'status'];

    public function headStaff(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'head_staff_id');
    }
}
