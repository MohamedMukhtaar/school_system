<?php

namespace App\Support;

use Carbon\CarbonInterface;

/** Shared lock-session rules for the API guard and the lock-screen endpoints. */
final class LockSession
{
    public static function isLocked($token): bool
    {
        return $token && in_array('locked', (array) $token->abilities, true);
    }

    public static function timeoutMinutes(): int
    {
        return max(1, (int) config('session.lock_timeout', 10));
    }

    public static function lockedAt($token): ?CarbonInterface
    {
        return self::isLocked($token) ? $token->updated_at : null;
    }

    public static function isExpired($token): bool
    {
        $lockedAt = self::lockedAt($token);

        return $lockedAt?->copy()->addMinutes(self::timeoutMinutes())->isPast() ?? false;
    }
}
