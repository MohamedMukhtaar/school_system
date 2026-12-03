<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\Request;

/**
 * The signed-in user's own profile (PUT /auth/profile, PUT /auth/preferences, POST /auth/profile-picture).
 */
class ProfileController extends Controller
{
    use ApiResponseTrait;

    /**
     * Save the signed-in user's screen preferences (theme, language …) — PUT /auth/preferences
     */
    public function updatePreferences(Request $request)
    {
        $validated = $request->validate([
            'theme' => 'nullable|string|in:light,dark,system',
            'language' => 'nullable|string|in:en,ar,so',
            'sidebarOrder' => 'nullable|array',
            'sidebarOrder.sections' => 'nullable|array',
            'sidebarOrder.sections.*' => 'string|max:100',
            'sidebarOrder.menus' => 'nullable|array',
            'sidebarOrder.menus.*' => 'array',
            'sidebarOrder.menus.*.*' => 'string|max:100',
            'sidebarOrder.tabs' => 'nullable|array',
            'sidebarOrder.tabs.*' => 'array',
            'sidebarOrder.tabs.*.*' => 'string|max:100',
        ]);
        $user = $request->user();
        $user->forceFill(['preferences' => array_merge($user->preferences ?? [], array_filter($validated, fn ($v) => $v !== null))])->saveQuietly();
        return response()->json(['success' => true, 'data' => $user->preferences]);
    }

    /**
     * Update authenticated user's profile info
     */
    public function updateProfile(Request $request)
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'prohibited',
            'username' => 'prohibited',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string|max:500',
        ]);
        $user->update($validated);
        return response()->json(['success' => true, 'user' => $user]);
    }

    /**
     * Update authenticated user's profile picture
     */
    public function updateProfilePicture(Request $request)
    {
        $user = $request->user();
        $request->validate([
            'profile_image' => 'required|image|max:2048',
        ]);

        // Store directly in public/upload/profile_images directory
        $uploadPath = 'upload/profile_images';
        $fullPath = public_path($uploadPath);

        // Create directory if it doesn't exist
        if (!file_exists($fullPath)) {
            mkdir($fullPath, 0755, true);
        }

        // Generate unique filename
        $filename = $user->id . '.' . $request->file('profile_image')->getClientOriginalExtension();
        $filePath = $uploadPath . '/' . $filename;

        // Move uploaded file to public directory
        $request->file('profile_image')->move($fullPath, $filename);

        $user->profile_image = '/' . $filePath;
        $user->save();

        return response()->json(['success' => true, 'profile_image' => $user->profile_image]);
    }
}
