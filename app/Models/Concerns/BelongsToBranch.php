<?php

namespace App\Models\Concerns;

use App\Support\CurrentBranch;
use Illuminate\Database\Eloquent\Builder;

/**
 * Multi-branch scoping.
 *  - Tables with branch_id: every query is limited to the current branch and new rows get it automatically.
 *  - Tables without branch_id declare `protected static string $branchVia = 'relation'` and are limited
 *    through that parent (e.g. terms -> academicYear, results -> exam).
 * Use Model::withoutBranchScope() for cross-branch work (reports for the whole organization, transfers).
 */
trait BelongsToBranch
{
    public static function bootBelongsToBranch(): void
    {
        static::addGlobalScope('branch', function (Builder $query) {
            $branchId = app(CurrentBranch::class)->id();
            if (! $branchId) {
                return;
            }
            $model = $query->getModel();
            $via = $model::branchRelation();
            if ($via) {
                // one parent relation, or several (e.g. a leave belongs to a staff member or a student)
                $query->where(function (Builder $outer) use ($via, $branchId) {
                    foreach ((array) $via as $i => $relation) {
                        $method = $i === 0 ? 'whereHas' : 'orWhereHas';
                        $outer->{$method}($relation, fn (Builder $q) => $q->where($q->getModel()->getTable() . '.branch_id', $branchId));
                    }
                });
            } else {
                $query->where($model->getTable() . '.branch_id', $branchId);
            }
        });

        static::creating(function ($model) {
            if (! $model::branchRelation() && empty($model->branch_id)) {
                $branchId = app(CurrentBranch::class)->id();
                if (! $branchId) {
                    throw new \DomainException('Choose a branch before adding ' . class_basename($model) . ' records.');
                }
                $model->branch_id = $branchId;
            }
        });
    }

    public static function branchRelation(): string|array|null
    {
        return property_exists(static::class, 'branchVia') ? static::$branchVia : null;
    }

    public function scopeWithoutBranchScope(Builder $query): Builder
    {
        return $query->withoutGlobalScope('branch');
    }

    public function scopeForBranch(Builder $query, int $branchId): Builder
    {
        $query->withoutGlobalScope('branch');
        $via = static::branchRelation();
        if (! $via) {
            return $query->where($this->getTable() . '.branch_id', $branchId);
        }
        return $query->where(function (Builder $outer) use ($via, $branchId) {
            foreach ((array) $via as $i => $relation) {
                $method = $i === 0 ? 'whereHas' : 'orWhereHas';
                $outer->{$method}($relation, fn (Builder $q) => $q->withoutGlobalScope('branch')->where($q->getModel()->getTable() . '.branch_id', $branchId));
            }
        });
    }
}
