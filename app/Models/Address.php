<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `addresses` (database/schema.sql). Generated with the schema; add business methods below. */
class Address extends Model
{
    use TracksEditor;

    protected $table = 'addresses';

    protected $fillable = [
        'line1',
        'line2',
        'district',
        'village',
        'area',
        'city',
        'region',
        'country',
        'postal_code',
    ];

    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class, 'address_id');
    }

    public function staff(): HasMany
    {
        return $this->hasMany(Staff::class, 'address_id');
    }

    public function students(): HasMany
    {
        return $this->hasMany(Student::class, 'address_id');
    }
}
