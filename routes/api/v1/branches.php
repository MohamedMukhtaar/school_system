<?php

use App\Http\Controllers\Api\BranchController;
use Illuminate\Support\Facades\Route;

/*
| Branches (multi-branch). Send the working branch on every request with the header  X-Branch-Id: <id>
| (or "all" for users with "view all branches"); without it the user's default branch is used.
*/
Route::middleware(['auth:sanctum', 'active.user', 'unlocked.session', 'branch'])->group(function () {
    Route::get('/', [BranchController::class, 'index']);
    Route::get('/current', [BranchController::class, 'current']);
    Route::post('/', [BranchController::class, 'store'])->middleware('permission:manage branches');
    Route::get('/{id}', [BranchController::class, 'show'])->middleware('permission:manage branches');
    Route::patch('/{id}', [BranchController::class, 'update'])->middleware('permission:manage branches');
    Route::delete('/{id}', [BranchController::class, 'destroy'])->middleware('permission:manage branches');
    Route::get('/{id}/users', [BranchController::class, 'users'])->middleware('permission:manage branches');
    Route::post('/{id}/users', [BranchController::class, 'attachUser'])->middleware('permission:manage branches');
    Route::delete('/{id}/users/{userId}', [BranchController::class, 'detachUser'])->middleware('permission:manage branches');
});
