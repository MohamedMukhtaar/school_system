<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Ensure API routes always return JSON responses
        $middleware->api(prepend: [
            \App\Http\Middleware\EnsureJsonResponse::class,
        ]);

        // Register Spatie Permission middleware aliases for Laravel 12
        $middleware->alias([
            'role' => \Spatie\Permission\Middleware\RoleMiddleware::class,
            'permission' => \Spatie\Permission\Middleware\PermissionMiddleware::class,
            'role_or_permission' => \Spatie\Permission\Middleware\RoleOrPermissionMiddleware::class,
            // Deactivated and suspended accounts lose their Sanctum token and cannot use protected APIs.
            'active.user' => \App\Http\Middleware\EnsureActiveUser::class,
            // A locked token may only unlock itself, check its lock state, or sign out.
            'unlocked.session' => \App\Http\Middleware\EnsureUnlockedSession::class,
            // Multi-branch: picks the working branch (X-Branch-Id header) for the request
            'branch' => \App\Http\Middleware\SetCurrentBranch::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Don't report certain exceptions
        $exceptions->dontReport([
            \Illuminate\Auth\AuthenticationException::class,
            \Illuminate\Validation\ValidationException::class,
            \Symfony\Component\HttpKernel\Exception\HttpException::class,
        ]);

        // Set the maximum number of attempts to report the same exception
        $exceptions->throttle(function (\Throwable $e) {
            return $e->getMessage();
        });
    })->create();
