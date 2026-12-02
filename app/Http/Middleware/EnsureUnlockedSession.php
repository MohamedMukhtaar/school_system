<?php

namespace App\Http\Middleware;

use App\Support\LockSession;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Stops a locked personal-access token from reading or changing school data.
 *
 * The small allow-list (unlock, lock status, logout, and /me) is deliberately
 * routed without this middleware so that the lock screen can be displayed,
 * verified, or signed out of. Every operational API route uses it.
 */
class EnsureUnlockedSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->user()?->currentAccessToken();

        if (LockSession::isLocked($token) && LockSession::isExpired($token)) {
            $token->delete();

            return response()->json([
                'success' => false,
                'code' => 'session_expired',
                'message' => 'Your locked session expired. Please sign in again.',
            ], 401);
        }

        if (LockSession::isLocked($token)) {
            return response()->json([
                'success' => false,
                'code' => 'session_locked',
                'message' => 'This session is locked. Enter your password to continue.',
            ], 423);
        }

        return $next($request);
    }
}
