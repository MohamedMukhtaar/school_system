<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;

class Period extends Model
{
    use BelongsToBranch;

    protected $fillable = ['branch_id', 'shift_id', 'name', 'period_no', 'start_time', 'end_time', 'type', 'status'];
}
