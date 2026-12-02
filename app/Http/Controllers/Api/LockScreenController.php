<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\LogsAuthActivity;
use App\Http\Controllers\Controller;
use App\Services\Auth\AuthPayload;
use App\Services\LocationService;
use App\Support\LockSession;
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
     * Lock user session. The current user can lock immediately; the lock
     * credential is always checked before the session can be opened again.
     */
    public function lock(Request $request)
    {
        $user = $request->user();
        $locationData = $this->locationFor($request);

        // Store lock state in user's current token metadata
        $token = $user->currentAccessToken();
        if (! LockSession::isLocked($token)) {
            $token->update([
                'abilities' => [...(array) $token->abilities, 'locked'],
                'updated_at' => now(),
            ]);
        }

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
                'locked_at' => LockSession::lockedAt($token)?->timestamp ?? now()->timestamp,
                'user' => $this->payload->lockSummary($user),
            ]
        ]);
    }

    /**
     * Unlock user session
     */
    public function unlock(Request $request)
    {
        $request->validate(['secret' => 'required|string|max:255']);

        $user = $request->user();
        $locationData = $this->locationFor($request);
        $token = $user->currentAccessToken();

        if (LockSession::isExpired($token)) {
            $token->delete();
            return $this->unauthorizedResponse('Your locked session expired. Please sign in again.');
        }

        $credential = $this->credentialType($user);
        $valid = match ($credential) {
            'pin' => Hash::check($request->secret, $user->lock_pin),
            'login_password' => Hash::check($request->secret, $user->password),
            default => false,
        };

        if (! $valid) {
            // Log failed unlock attempt
            $this->logAuthActivity([
                'user' => $user,
                'request' => $request,
                'locationData' => $locationData,
                'event' => 'unlock_attempt',
                'message' => 'Failed unlock attempt - invalid lock credential',
            ]);

            return $this->unauthorizedResponse($credential === 'setup'
                ? 'Create a lock PIN or choose your sign-in password first.'
                : 'Incorrect lock credential.');
        }

        // Remove lock state from user's current token
        $abilities = array_values(array_filter((array) $token->abilities, function ($ability) {
            return $ability !== 'locked';
        }));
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

    /** Set a separate numeric PIN, or explicitly use the sign-in password. */
    public function setCredential(Request $request)
    {
        $request->validate([
            'method' => 'required|in:pin,login_password',
            'login_password' => 'required|string|max:255',
            'pin' => 'required_if:method,pin|nullable|string|regex:/^\\d{4,12}$/|same:pin_confirmation',
            'pin_confirmation' => 'required_if:method,pin|nullable|string',
        ], [
            'pin.regex' => 'Lock PIN must contain 4 to 12 digits.',
            'pin.same' => 'Lock PIN confirmation does not match.',
        ]);

        $user = $request->user();
        $locationData = $this->locationFor($request);
        $token = $user->currentAccessToken();

        if (LockSession::isExpired($token)) {
            $token->delete();
            return $this->unauthorizedResponse('Your locked session expired. Please sign in again.');
        }

        // Without this check, somebody who finds an unattended locked screen
        // could set their own PIN and take over the active session.
        if (! Hash::check($request->login_password, $user->password)) {
            $this->logAuthActivity([
                'user' => $user,
                'request' => $request,
                'locationData' => $locationData,
                'event' => 'lock_credential_attempt',
                'message' => 'Failed lock credential setup - invalid sign-in password',
            ]);

            return $this->unauthorizedResponse('Your sign-in password is incorrect.');
        }

        if ($request->method === 'pin' && Hash::check($request->pin, $user->password)) {
            return $this->validationErrorResponse([
                'pin' => ['Choose a Lock PIN different from your sign-in password.'],
            ]);
        }

        $usingLoginPassword = $request->method === 'login_password';
        $user->forceFill([
            'lock_pin' => $usingLoginPassword ? null : Hash::make($request->pin),
            'lock_uses_login_password' => $usingLoginPassword,
        ])->save();

        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'lock_credential_set',
            'message' => $usingLoginPassword ? 'Lock set to use sign-in password' : 'Separate lock PIN created',
        ]);

        return response()->json([
            'success' => true,
            'message' => $usingLoginPassword ? 'Lock will use your sign-in password.' : 'Lock PIN created successfully.',
            'data' => ['lock_method' => $this->credentialType($user)],
        ]);
    }

    /**
     * Check if user session is locked
     */
    public function checkLock(Request $request)
    {
        $user = $request->user();
        $token = $request->user()->currentAccessToken();

        if (LockSession::isExpired($token)) {
            $token->delete();
            return $this->unauthorizedResponse('Your locked session expired. Please sign in again.');
        }

        $isLocked = LockSession::isLocked($token);

        return response()->json([
            'success' => true,
            'data' => [
                'is_locked' => $isLocked,
                'locked_at' => LockSession::lockedAt($token)?->timestamp,
                'user' => $isLocked ? $this->payload->lockSummary($user) : null,
                'lock_method' => $this->credentialType($user),
                'lock_timeout_minutes' => LockSession::timeoutMinutes(),
            ]
        ]);
    }

    private function credentialType($user): string
    {
        if ($user->lock_pin) return 'pin';
        if ($user->lock_uses_login_password) return 'login_password';

        return 'setup';
    }
}
