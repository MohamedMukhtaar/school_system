<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Contracts\Debug\ExceptionHandler;
use App\Exceptions\Handler;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Bind our custom exception handler
        $this->app->singleton(ExceptionHandler::class, Handler::class);

        // Multi-branch: the branch the current request works in
        $this->app->scoped(\App\Support\CurrentBranch::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // notifications for requests that wait for a decision (leave, expenses)
        \App\Services\Notifier::register();

        // Activity log doubles as the schema's audit_logs: remember the branch and IP of every entry
        \Spatie\Activitylog\Models\Activity::creating(function ($activity) {
            $activity->branch_id ??= app(\App\Support\CurrentBranch::class)->id();
            $activity->ip_address ??= request()?->ip();
        });
    }
}
