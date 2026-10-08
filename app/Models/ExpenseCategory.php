<?php

namespace App\Models;

use App\Models\Concerns\TracksEditor;
use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `expense_categories` (database/schema.sql). Generated with the schema; add business methods below. */
class ExpenseCategory extends Model
{
    use BelongsToBranch, TracksEditor;

    protected $table = 'expense_categories';

    protected $casts = ['default_amount' => 'decimal:2'];

    protected $fillable = [
        'category',
        'default_amount',
        'description',
        'status',
        'branch_id',
        'name',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(Expense::class, 'expense_category_id');
    }
}
