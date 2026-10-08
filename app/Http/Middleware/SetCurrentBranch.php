<?php

namespace App\Http\Middleware;

use App\Models\Branch;
use App\Support\CurrentBranch;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Picks the branch for this request:
 *   X-Branch-Id: <id>  -> that branch (the user must be allowed to open it)
 *   X-Branch-Id: all   -> every branch (only users with "view all branches")
 *   no header          -> the user's default branch (users.branch_id), else their primary user_branch row
 */
class SetCurrentBranch
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $current = app(CurrentBranch::class);
        if (! $user) {
            return $next($request);
        }

        $requested = $request->header('X-Branch-Id', $request->query('branch_id'));

        if ($requested === 'all') {
            if (! $user->can('view all branches')) {
                return response()->json(['success' => false, 'message' => 'You can only work in your own branches.'], 403);
            }
            $current->setAll();
            return $next($request);
        }

        $default = fn () => $user->branch_id ? Branch::find($user->branch_id) : $user->branches()->orderByDesc('user_branch.is_primary')->first();
        $branch = $requested ? Branch::find($requested) : $default();

        // a branch the user may no longer open (deleted, access removed) falls back to their default branch;
        // the response says which branch was used so the screen can correct itself
        if ($requested && (! $branch || ! $user->canAccessBranch($branch->id) || ($branch->status !== 'active' && ! $user->can('manage branches')))) {
            $branch = $default();
        }
        if ($branch && ! $user->canAccessBranch($branch->id)) {
            return response()->json(['success' => false, 'message' => 'You do not have access to this branch.'], 403);
        }

        $current->set($branch);
        $response = $next($request);
        if ($branch) {
            $response->headers->set('X-Branch-Id', (string) $branch->id);
        }
        return $response;
    }
}
