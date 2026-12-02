<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserStatus;
use App\Enums\UserType;
use App\Http\Controllers\Api\Concerns\LogsAuthActivity;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\AuthPayload;
use App\Services\LocationService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/**
 * Sign-in / sign-out and the current user.
 *
 * Related endpoints live in:
 *  - PasswordController     (forgot / reset / change password)
 *  - ProfileController      (profile, preferences, profile picture)
 *  - LockScreenController   (lock, unlock, check-lock)
 */
class AuthController extends Controller
{
    use ApiResponseTrait;
    use LogsAuthActivity;

    public function __construct(LocationService $locationService, protected AuthPayload $payload)
    {
        $this->locationService = $locationService;
    }

    /** One school sign-in for administrators, teachers, staff, parents, and other active users. */
    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required|string|max:255',
            'password' => 'required|string',
            'rememberMe' => 'nullable|boolean',
        ]);

        $locationData = $this->locationFor($request);

        $user = $this->attemptLogin($request, $locationData, null, 'login', 'Failed login attempt');
        if ($user instanceof JsonResponse) {
            return $user;
        }

        $token = $this->issueToken($user, 'auth_token', $request->boolean('rememberMe'));
        $user->load(['roles']);

        // Log successful login
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'login',
            'message' => 'User logged in',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Login successful',
            'data' => [
                'user' => $this->payload->forLogin($user),
                'token' => $token
            ]
        ]);
    }

    /**
     * Admin login - only for users with user_type 'admin'
     */
    public function adminLogin(Request $request)
    {
        $request->validate([
            'email' => 'required|string|max:255',
            'password' => 'required|string',
            'rememberMe' => 'nullable|boolean',
        ]);

        $locationData = $this->locationFor($request);

        $user = $this->attemptLogin($request, $locationData, UserType::ADMIN, 'admin_login', 'Failed admin login attempt', [
            'type' => 'admin',
        ]);
        if ($user instanceof JsonResponse) {
            return $user;
        }

        $token = $this->issueToken($user, 'admin_auth_token', $request->boolean('rememberMe'));

        // Load roles and permissions relationships
        $user->load(['roles']);

        // Log successful admin login
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'admin_login',
            'message' => 'Admin logged in',
            'extra' => [
                'type' => 'admin',
            ]
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Admin login successful',
            'data' => [
                'user' => $this->payload->forAdmin($user),
                'token' => $token
            ]
        ]);
    }

    /**
     * Logout user (revoke token)
     */
    public function logout(Request $request)
    {
        $user = $request->user();
        $locationData = $this->locationFor($request);

        // Log logout
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'logout',
            'message' => 'User logged out',
        ]);

        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully'
        ]);
    }

    /**
     * Get authenticated user
     */
    public function me(Request $request)
    {
        $user = $request->user();

        // Load roles and permissions relationships
        $user->load(['roles']);

        return response()->json([
            'success' => true,
            'data' => [
                'user' => $this->payload->forMe($user),
            ]
        ]);
    }

    /**
     * Check credentials, optional user type and status. Returns the user, or the error
     * response to send (failed attempts are logged with $event / $failMessage).
     */
    private function attemptLogin(
        Request $request,
        array $locationData,
        ?UserType $expectedType,
        string $event,
        string $failMessage,
        array $extra = []
    ): User|JsonResponse {
        $logFailure = function (?string $reason) use ($request, $locationData, $event, $failMessage, $extra) {
            $this->logAuthActivity([
                'user' => null,
                'request' => $request,
                'locationData' => $locationData,
                'event' => $event,
                'message' => $failMessage,
                'extra' => array_merge(
                    ['email' => $request->email],
                    $extra,
                    $reason === null ? [] : ['reason' => $reason]
                ),
            ]);
        };

        $login = trim((string) $request->email);
        $user = User::where('email', $login)->orWhere('username', $login)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            $logFailure(null);

            return $this->unauthorizedResponse('Invalid credentials');
        }

        if ($expectedType && $user->user_type !== $expectedType) {
            $logFailure('Wrong user type');

            return $this->unauthorizedResponse('Invalid credentials');
        }

        if ($user->status !== UserStatus::ACTIVE) {
            $logFailure('Inactive or suspended user');

            return $this->forbiddenResponse('This account is not active. Please contact the school administrator.');
        }

        return $user;
    }

    /** Revoke all existing tokens, stamp last_login_at and create an expiring token. */
    private function issueToken(User $user, string $name, bool $rememberMe = false): string
    {
        $user->tokens()->delete();

        $user->forceFill(['last_login_at' => now()])->saveQuietly();

        // Standard sign-ins expire with the configured school session lifetime.
        // A "Remember me" sign-in deliberately has the same 30-day duration as
        // its browser cookie; neither can remain valid forever.
        $minutes = $rememberMe
            ? 30 * 24 * 60
            : max(1, (int) config('session.lifetime', 120));

        return $user->createToken($name, ['*'], now()->addMinutes($minutes))->plainTextToken;
    }
}
