<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\LogsAuthActivity;
use App\Http\Controllers\Controller;
use App\Services\Auth\AuthPayload;
use App\Services\LocationService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/**
 * Lock screen (POST /auth/lock, POST /auth/unlock, GET /auth/check-lock).
 * The lock flag is stored as a "locked" ability on the current Sanctum token.
 */
class LockScreenController extends Controller
{
    use ApiResponseTrait;
    use LogsAuthActivity;

    public function __construct(LocationService $locationService, protected AuthPayload $payload)
    {
        $this->locationService = $locationService;
    }

    /**
     * Lock user session (no password needed to lock; unlocking needs it)
     */
    public function lock(Request $request)
    {
        // Locking needs no password (the user is already signed in); unlocking does.
        $request->validate([
            'password' => 'nullable|string',
        ]);

        $user = $request->user();
        $locationData = $this->locationFor($request);

        // If a password is sent, it must be correct
        if ($request->filled('password') && !Hash::check($request->password, $user->password)) {
            // Log failed lock attempt
            $this->logAuthActivity([
                'user' => $user,
                'request' => $request,
                'locationData' => $locationData,
                'event' => 'lock_attempt',
                'message' => 'Failed lock attempt - invalid password',
            ]);

            return $this->unauthorizedResponse('Invalid password');
        }

        // Store lock state in user's current token metadata
        $token = $request->user()->currentAccessToken();
        $token->update([
            'abilities' => array_merge($token->abilities, ['locked']),
            'updated_at' => now(),
        ]);

        // Log successful lock
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'lock',
            'message' => 'User session locked',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Session locked successfully',
            'data' => [
                'locked_at' => now()->timestamp,
                'user' => $this->payload->lockSummary($user),
            ]
        ]);
    }

    /**
     * Unlock user session
     */
    public function unlock(Request $request)
    {
        $request->validate([
            'password' => 'required|string',
        ]);

        $user = $request->user();
        $locationData = $this->locationFor($request);

        // Verify password
        if (!Hash::check($request->password, $user->password)) {
            // Log failed unlock attempt
            $this->logAuthActivity([
                'user' => $user,
                'request' => $request,
                'locationData' => $locationData,
                'event' => 'unlock_attempt',
                'message' => 'Failed unlock attempt - invalid password',
            ]);

            return $this->unauthorizedResponse('Invalid password');
        }

        // Remove lock state from user's current token
        $token = $request->user()->currentAccessToken();
        $abilities = array_filter($token->abilities, function ($ability) {
            return $ability !== 'locked';
        });
        $token->update([
            'abilities' => $abilities,
            'updated_at' => now(),
        ]);

        // Log successful unlock
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'unlock',
            'message' => 'User session unlocked',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Session unlocked successfully',
        ]);
    }

    /**
     * Check if user session is locked
     */
    public function checkLock(Request $request)
    {
        $user = $request->user();
        $token = $request->user()->currentAccessToken();

        $isLocked = in_array('locked', $token->abilities);

        return response()->json([
            'success' => true,
            'data' => [
                'is_locked' => $isLocked,
                'locked_at' => $isLocked ? $token->updated_at->timestamp : null,
                'user' => $isLocked ? $this->payload->lockSummary($user) : null
            ]
        ]);
    }
}
