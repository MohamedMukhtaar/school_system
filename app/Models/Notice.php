<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;

class Notice extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $fillable = ['branch_id', 'title', 'audience', 'notice_date', 'body', 'conclusion', 'signatory', 'status', 'created_by'];
    protected $casts = ['notice_date' => 'date:Y-m-d'];
}
