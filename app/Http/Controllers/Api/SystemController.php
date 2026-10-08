<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

/**
 * Database version check. When new code arrives before `php artisan migrate` was run, screens fail with
 * "table / column not found". The app asks /system/status after login and offers an administrator
 * a one-click update (runs the pending migrations).
 */
class SystemController extends BaseController
{
    private function pending(): array
    {
        $migrator = app('migrator');
        if (! $migrator->repositoryExists()) {
            return ['(all)'];
        }
        $files = $migrator->getMigrationFiles(array_merge($migrator->paths(), [database_path('migrations')]));
        return array_values(array_diff(array_keys($files), $migrator->getRepository()->getRan()));
    }

    /** GET /system/status */
    public function status(Request $request)
    {
        $pending = $this->pending();
        return $this->successResponse([
            'database_ok' => ! $pending,
            'pending_migrations' => $pending,
            'can_update' => $request->user()?->can('manage settings') ?? false,
        ]);
    }

    /** POST /system/migrate — runs the pending migrations (administrators only). */
    public function migrate(Request $request)
    {
        abort_unless($request->user()->can('manage settings'), 403, 'Only an administrator can update the database.');
        $before = $this->pending();
        if (! $before) {
            return $this->successResponse(['ran' => []], 'The database is already up to date.');
        }
        try {
            Artisan::call('migrate', ['--force' => true]);
            Artisan::call('optimize:clear');
        } catch (\Throwable $e) {
            return $this->errorResponse('The database update stopped: ' . $e->getMessage(), [], 500);
        }
        $this->logActivity('Database updated', null, ['migrations' => $before], 'updated');
        $left = $this->pending();
        return $left
            ? $this->errorResponse('Some updates could not be applied: ' . implode(', ', $left), [], 500)
            : $this->successResponse(['ran' => $before], count($before) . ' database update(s) applied.');
    }
}
