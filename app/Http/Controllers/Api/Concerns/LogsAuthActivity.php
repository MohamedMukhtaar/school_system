<?php

namespace App\Http\Controllers\Api\Concerns;

use App\Models\User;
use App\Services\LocationService;
use Illuminate\Http\Request;

/**
 * Shared helpers for the auth controllers: location lookup, activity
 * logging ("auth" log) and verification / reset code generation.
 *
 * The using class must expose a LocationService as $this->locationService.
 */
trait LogsAuthActivity
{
    protected LocationService $locationService;

    /** Geo data for the request IP (used in every auth log entry). */
    protected function locationFor(Request $request): array
    {
        return $this->locationService->getLocationData($request->ip());
    }

    /** Random 4-digit code (email verification / password reset). */
    protected function fourDigitCode(): string
    {
        return str_pad(random_int(1000, 9999), 4, '0', STR_PAD_LEFT);
    }

    /**
     * Log an authentication activity.
     *
     * @param array{user:?User, request:Request, locationData:array, event:string, message:string, extra?:array} $params
     */
    protected function logAuthActivity(array $params): void
    {
        $user = $params['user'] ?? null;
        $request = $params['request'];
        $locationData = $params['locationData'];
        $event = $params['event'];
        $message = $params['message'];
        $extra = $params['extra'] ?? [];

        $properties = array_merge([
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'country' => $locationData['country'],
            'city' => $locationData['city'],
            'address' => $locationData['address'],
            'latitude' => $locationData['latitude'],
            'longitude' => $locationData['longitude'],
            'event' => $event,
            'subject_type' => User::class,
        ], $extra);

        if ($user) {
            $properties['user_id'] = $user->id;
            $properties['email'] = $user->email;
            activity('auth')
                ->causedBy($user)
                ->withProperties($properties)
                ->log($message);
        } else {
            activity('auth')
                ->withProperties($properties)
                ->log($message);
        }
    }
}
