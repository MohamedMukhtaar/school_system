<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\LogsAuthActivity;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\LocationService;
use App\Services\MailService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;

/**
 * Password recovery and change (POST /auth/forgot-password, /auth/reset-password, /auth/change-password).
 */
class PasswordController extends Controller
{
    use ApiResponseTrait;
    use LogsAuthActivity;

    public function __construct(protected MailService $mailService, LocationService $locationService)
    {
        $this->locationService = $locationService;
    }

    /**
     * Send password reset code
     */
    public function forgotPassword(Request $request)
    {
        $request->validate([
            'email' => 'required|string|email',
        ]);

        $locationData = $this->locationFor($request);

        $user = User::where('email', $request->email)->first();

        if (!$user) {
            // Log failed password reset request
            $this->logAuthActivity([
                'user' => null,
                'request' => $request,
                'locationData' => $locationData,
                'event' => 'forgot_password',
                'message' => 'Failed password reset request',
                'extra' => [
                    'email' => $request->email,
                    'reason' => 'User not found',
                ]
            ]);

            return $this->notFoundResponse('Invalid email address');
        }

        $resetCode = $this->fourDigitCode();

        $user->update([
            'reset_code' => $resetCode,
        ]);

        // Log password reset request
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'forgot_password',
            'message' => 'Password reset requested',
        ]);

        // Send password reset email using MailService (queued)
        try {
            $this->mailService->sendEmailQueued($user, 'password_reset', [
                'reset_code' => $resetCode
            ]);
            $message = 'Password reset code sent successfully. Please check your email.';
        } catch (\Exception $e) {
            Log::error('Failed to queue password reset email: ' . $e->getMessage());
            $message = 'Password reset code generated, but failed to queue email. Please check your email configuration.';
        }

        return response()->json([
            'success' => true,
            'message' => $message,
        ]);
    }

    /**
     * Reset password using reset code
     */
    public function resetPassword(Request $request)
    {
        $request->validate([
            'email' => 'required|string|email',
            'reset_code' => 'required|string|size:4',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $locationData = $this->locationFor($request);

        $user = User::where('email', $request->email)
            ->where('reset_code', $request->reset_code)
            ->first();

        if (!$user) {
            // Log failed password reset
            $this->logAuthActivity([
                'user' => null,
                'request' => $request,
                'locationData' => $locationData,
                'event' => 'reset_password',
                'message' => 'Failed password reset',
                'extra' => [
                    'email' => $request->email,
                    'reason' => 'Invalid reset code',
                ]
            ]);

            return $this->errorResponse('Invalid reset code or email', [
                'reset_code' => ['Invalid reset code or email']
            ], 400);
        }

        $user->update([
            'password' => Hash::make($request->password),
            'reset_code' => null,
        ]);

        // Revoke all existing tokens for this user
        $user->tokens()->delete();

        // Log successful password reset
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'reset_password',
            'message' => 'Password reset successfully',
        ]);

        // Send password reset confirmation email (queued)
        try {
            $this->mailService->sendEmailQueued($user, 'password_reset_confirmation', []);
        } catch (\Exception $e) {
            // Log the error but don't fail password reset
            Log::error('Failed to queue password reset confirmation email: ' . $e->getMessage());
        }

        return response()->json([
            'success' => true,
            'message' => 'Password reset successfully',
        ]);
    }

    /**
     * Change authenticated user's password
     */
    public function changePassword(Request $request)
    {
        $user = $request->user();
        $request->validate([
            'current_password' => 'required|string',
            'new_password' => 'required|string|min:8|confirmed',
        ]);
        if (!Hash::check($request->current_password, $user->password)) {
            return $this->badRequestResponse('Current password is incorrect');
        }
        $user->password = Hash::make($request->new_password);
        $user->save();
        return response()->json(['success' => true, 'message' => 'Password changed successfully']);
    }
}
