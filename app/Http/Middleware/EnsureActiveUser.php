<?php

namespace App\Http\Middleware;

use App\Enums\UserStatus;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Deny every protected request once an administrator has deactivated or suspended the account. */
class EnsureActiveUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user || $user->status === UserStatus::ACTIVE) {
            return $next($request);
        }

        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'success' => false,
            'code' => 'account_inactive',
            'message' => 'This account has been deactivated. Please contact the school administrator.',
        ], 403);
    }
}
