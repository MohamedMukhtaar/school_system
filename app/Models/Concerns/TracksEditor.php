<?php

namespace App\Models\Concerns;

use App\Models\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Records who added or last changed the row (updated_by) — shown in the "Who" column. */
trait TracksEditor
{
    public static function bootTracksEditor(): void
    {
        static::saving(function ($model) {
            if ($id = auth()->id()) {
                $model->updated_by = $id;
            }
        });
    }

    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
