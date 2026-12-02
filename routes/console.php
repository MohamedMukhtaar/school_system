<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Personal access tokens are the application's API sessions. Expired tokens
// are removed daily, after one day of retention for incident investigation.
Schedule::command('sanctum:prune-expired --hours=24')->daily();
