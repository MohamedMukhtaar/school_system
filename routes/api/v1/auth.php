<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\LockScreenController;
use App\Http\Controllers\Api\PasswordController;
use App\Http\Controllers\Api\ProfileController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Auth API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register auth API routes for your application.
| These routes are loaded by the RouteServiceProvider within a group which
| is assigned the "api" middleware group. Enjoy building your API!
|
*/

// Public routes (no authentication required)
Route::post('/login', [AuthController::class, 'login']);
Route::post('/admin/login', [AuthController::class, 'adminLogin']);
Route::post('/google/login', [AuthController::class, 'googleLogin']);
Route::post('/forgot-password', [PasswordController::class, 'forgotPassword']);
Route::post('/reset-password', [PasswordController::class, 'resetPassword']);
Route::post('/check-token', [AuthController::class, 'checkToken']);

// Protected routes (authentication required)
Route::middleware(['auth:sanctum', 'active.user'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    // These must stay reachable while the session is locked.
    Route::post('/lock', [LockScreenController::class, 'lock']);
    Route::post('/unlock', [LockScreenController::class, 'unlock']);
    Route::post('/lock-credential', [LockScreenController::class, 'setCredential']);
    Route::get('/check-lock', [LockScreenController::class, 'checkLock']);

    Route::middleware('unlocked.session')->group(function () {
        // Update FCM token
        Route::post('/update-fcm-token', [AuthController::class, 'updateFcmToken']);

        // Profile routes
        Route::put('/profile', [ProfileController::class, 'updateProfile']);
        Route::put('/preferences', [ProfileController::class, 'updatePreferences']);
        Route::post('/profile-picture', [ProfileController::class, 'updateProfilePicture']);
        Route::post('/change-password', [PasswordController::class, 'changePassword']);
    });
});
