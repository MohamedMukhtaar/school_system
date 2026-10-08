<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `branch_settings` (database/schema.sql). Generated with the schema; add business methods below. */
class BranchSetting extends Model
{
    use TracksEditor;

    protected $table = 'branch_settings';

    protected $fillable = [
        'branch_id',
        'key',
        'value',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }
}
