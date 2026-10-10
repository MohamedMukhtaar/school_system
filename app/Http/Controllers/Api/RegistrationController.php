<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserStatus;
use App\Http\Controllers\Api\Concerns\LogsAuthActivity;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\AuthPayload;
use App\Services\LocationService;
use App\Services\MailService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;

/**
 * Sign-up and email verification (POST /auth/register, /auth/verify, /auth/resend-verification).
 */
class RegistrationController extends Controller
{
    use ApiResponseTrait;
    use LogsAuthActivity;

    public function __construct(
        protected MailService $mailService,
        LocationService $locationService,
        protected AuthPayload $payload
    ) {
        $this->locationService = $locationService;
    }

    /**
     * Register a new user
     */
    public function register(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $locationData = $this->locationFor($request);

        $emailVerificationCode = $this->fourDigitCode();

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'email_verification_code' => $emailVerificationCode,
            'email_verification_expires_at' => now()->addMinutes(30),
            'status' => UserStatus::INACTIVE, // User is inactive until email is verified
        ]);

        // Log user registration
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'register',
            'message' => 'User registered',
        ]);

        // Send verification email using MailService (queued)
        try {
            $this->mailService->sendEmailQueued($user, 'verification', [
                'verification_code' => $emailVerificationCode
            ]);
        } catch (\Exception $e) {
            // Log the error but don't fail registration
            Log::error('Failed to queue verification email: ' . $e->getMessage());
        }

        return response()->json([
            'success' => true,
            'message' => 'User registered successfully. Please check your email to verify your account.',
            'data' => [
                'user' => $this->payload->basic($user),
            ]
        ], 201);
    }

    /**
     * Verify email address
     */
    public function verify(Request $request)
    {
        $request->validate([
            'email' => 'required|string|email',
            'verification_code' => 'required|string|size:4',
        ]);

        $locationData = $this->locationFor($request);

        $user = User::where('email', $request->email)
            ->where('email_verification_code', $request->verification_code)
            ->first();

        if (!$user) {
            // Log failed email verification
            $this->logAuthActivity([
                'user' => null,
                'request' => $request,
                'locationData' => $locationData,
                'event' => 'verify',
                'message' => 'Failed email verification',
                'extra' => [
                    'email' => $request->email,
                    'reason' => 'Invalid verification code',
                ]
            ]);

            return $this->errorResponse('Invalid verification code or email', [
                'verification_code' => ['Invalid verification code or email']
            ], 400);
        }

        // Check if verification code has expired
        if ($user->email_verification_expires_at && now()->isAfter($user->email_verification_expires_at)) {
            // Log failed email verification due to expired code
            $this->logAuthActivity([
                'user' => null,
                'request' => $request,
                'locationData' => $locationData,
                'event' => 'verify',
                'message' => 'Failed email verification',
                'extra' => [
                    'email' => $request->email,
                    'reason' => 'Expired verification code',
                ]
            ]);

            return $this->errorResponse('Verification code has expired', [
                'verification_code' => ['Verification code has expired. Please request a new one.']
            ], 400);
        }

        $user->update([
            'email_verified_at' => now(),
            'email_verification_code' => null,
            'email_verification_expires_at' => null,
            'status' => UserStatus::ACTIVE,
        ]);

        // Log successful email verification
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'verify',
            'message' => 'Email verified',
        ]);

        // Send welcome email (queued)
        try {
            $this->mailService->sendEmailQueued($user, 'welcome', []);
        } catch (\Exception $e) {
            // Log the error but don't fail verification
            Log::error('Failed to queue welcome email: ' . $e->getMessage());
        }

        return response()->json([
            'success' => true,
            'message' => 'Email verified successfully',
            'data' => [
                'user' => $this->payload->basic($user),
            ]
        ]);
    }

    /**
     * Resend verification code
     */
    public function resendVerification(Request $request)
    {
        $request->validate([
            'email' => 'required|string|email',
        ]);

        $locationData = $this->locationFor($request);

        $user = User::where('email', $request->email)->first();

        if (!$user) {
            return $this->notFoundResponse('User not found');
        }

        if ($user->email_verified_at) {
            return $this->errorResponse('Email is already verified', [
                'email' => ['Email is already verified']
            ], 400);
        }

        $emailVerificationCode = $this->fourDigitCode();

        $user->update([
            'email_verification_code' => $emailVerificationCode,
            'email_verification_expires_at' => now()->addMinutes(30),
        ]);

        // Log verification code resend
        $this->logAuthActivity([
            'user' => $user,
            'request' => $request,
            'locationData' => $locationData,
            'event' => 'resend_verification',
            'message' => 'Verification code resent',
        ]);

        // Send verification email using MailService (queued)
        try {
            $this->mailService->sendEmailQueued($user, 'verification', [
                'verification_code' => $emailVerificationCode
            ]);
        } catch (\Exception $e) {
            Log::error('Failed to queue verification email: ' . $e->getMessage());
        }

        return response()->json([
            'success' => true,
            'message' => 'Verification code sent successfully. Please check your email.',
        ]);
    }
}
