<?php

use App\Http\Controllers\Api\ActivityController;
use App\Http\Controllers\Api\BranchSettingController;
use App\Http\Controllers\Api\GraduationController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\SchoolResourceController;
use App\Http\Controllers\Api\StudentAccountController;
use Illuminate\Support\Facades\Route;

/*
| School data (every table of database/schema.sql, see config/school.php).
| Permissions are checked inside the controllers ("view|create|edit|delete {module}").
*/
Route::middleware(['auth:sanctum', 'branch'])->group(function () {
    // Settings (key / value per branch) and the grading system
    Route::get('/settings', [BranchSettingController::class, 'list']);
    Route::put('/settings/{key}', [BranchSettingController::class, 'save']);
    Route::put('/grading-scales/replace', [BranchSettingController::class, 'replaceGrades']);

    // Activity logs and trash (from the server's activity log)
    Route::get('/activity', [ActivityController::class, 'activity']);
    Route::get('/trash', [ActivityController::class, 'trash']);
    Route::post('/trash/{activity}/restore', [ActivityController::class, 'restoreItem']);
    Route::delete('/trash/{activity}', [ActivityController::class, 'purge']);

    // Notifications of the signed-in user
    Route::get('/notifications', [NotificationController::class, 'mine']);
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'read']);

    // Graduation history
    Route::get('/graduations', [GraduationController::class, 'list']);
    Route::post('/graduations', [GraduationController::class, 'store']);
    Route::delete('/graduations/{id}', [GraduationController::class, 'destroy']);

    // Student fees
    Route::get('/students/{id}/statement', [StudentAccountController::class, 'statement']);
    Route::post('/charges/from-structure', [StudentAccountController::class, 'charge']);
    Route::post('/payments', [StudentAccountController::class, 'pay']);

    // Generic CRUD (+ several lists in one request for the start-up load)
    Route::post('/uploads/photo', [SchoolResourceController::class, 'uploadPhoto']);
    Route::post('/batch', [SchoolResourceController::class, 'batch']);
    Route::get('/{resource}', [SchoolResourceController::class, 'index']);
    Route::post('/{resource}', [SchoolResourceController::class, 'store']);
    Route::post('/{resource}/bulk', [SchoolResourceController::class, 'bulk']);
    Route::get('/{resource}/trashed/list', [SchoolResourceController::class, 'trashed']);
    Route::post('/{resource}/{id}/restore', [SchoolResourceController::class, 'restoreRow']);
    Route::get('/{resource}/{id}', [SchoolResourceController::class, 'showRow']);
    Route::patch('/{resource}/{id}', [SchoolResourceController::class, 'updateRow']);
    Route::delete('/{resource}/{id}', [SchoolResourceController::class, 'destroyRow']);
});
