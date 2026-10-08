<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Table `shifts` — school shifts (Morning, Afternoon …). */
class Shift extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'shifts';

    protected $fillable = ['branch_id', 'name', 'start_time', 'end_time', 'description', 'status'];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }
}
