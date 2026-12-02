<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Table `responsibles` (database/schema.sql). Generated with the schema; add business methods below. */
class Responsible extends Model
{
    use SoftDeletes, BelongsToBranch, TracksEditor;

    protected $table = 'responsibles';

    protected $fillable = [
        'branch_id',
        'user_id',
        'name',
        'phone1',
        'phone2',
        'state',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function students(): HasMany
    {
        return $this->hasMany(Student::class, 'responsible_id');
    }

    public function paymentPlans(): HasMany
    {
        return $this->hasMany(PaymentPlan::class, 'responsible_id');
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(Receipt::class, 'responsible_id');
    }
}
