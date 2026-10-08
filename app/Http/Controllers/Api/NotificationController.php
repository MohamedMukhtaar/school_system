<?php

namespace App\Http\Controllers\Api;

use App\Models\UserNotification;
use Illuminate\Http\Request;

/** The signed-in user's notifications (bell in the header). */
class NotificationController extends BaseController
{
    /** GET /school/notifications → { data: latest 30, unread } */
    public function mine(Request $request)
    {
        $query = UserNotification::where('user_id', $request->user()->id);
        return response()->json([
            'success' => true,
            'data' => (clone $query)->latest('id')->limit(30)->get(['id', 'title', 'message', 'type', 'link', 'is_read', 'created_at']),
            'unread' => (clone $query)->where('is_read', false)->count(),
        ]);
    }

    /** POST /school/notifications/{id}/read */
    public function read(Request $request, $id)
    {
        UserNotification::where('user_id', $request->user()->id)->whereKey($id)->update(['is_read' => true, 'read_at' => now()]);
        return $this->successResponse(null, 'Marked as read');
    }

    /** POST /school/notifications/read-all */
    public function readAll(Request $request)
    {
        UserNotification::where('user_id', $request->user()->id)->where('is_read', false)->update(['is_read' => true, 'read_at' => now()]);
        return $this->successResponse(null, 'All marked as read');
    }
}
