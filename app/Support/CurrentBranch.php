<?php

namespace App\Support;

use App\Models\Branch;

/**
 * The branch the current request works in (multi-branch).
 * Set by the SetCurrentBranch middleware from the X-Branch-Id header or the user's default branch.
 * When no branch is set (console, seeders, admin "all branches" view) queries are not filtered.
 */
class CurrentBranch
{
    private ?Branch $branch = null;
    private bool $all = false;

    public function set(?Branch $branch): void
    {
        $this->branch = $branch;
        $this->all = false;
    }

    /** Admin "All branches" view: reads are not filtered, writes still need a branch. */
    public function setAll(): void
    {
        $this->branch = null;
        $this->all = true;
    }

    public function get(): ?Branch
    {
        return $this->branch;
    }

    public function id(): ?int
    {
        return $this->branch?->id;
    }

    public function isAll(): bool
    {
        return $this->all;
    }

    /** Run a callback inside another branch (jobs, branch transfers, seeders). */
    public function within(Branch $branch, callable $callback): mixed
    {
        [$previous, $previousAll] = [$this->branch, $this->all];
        $this->set($branch);
        try {
            return $callback();
        } finally {
            [$this->branch, $this->all] = [$previous, $previousAll];
        }
    }
}
