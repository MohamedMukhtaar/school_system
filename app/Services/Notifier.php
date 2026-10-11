<?php

namespace App\Services;

use App\Models\Expense;
use App\Models\StaffLeave;
use App\Models\User;
use App\Models\UserNotification;
use App\Support\CurrentBranch;

/**
 * Notifications shown under the bell in the header (table user_notifications).
 * Requests that need someone's decision notify the users who may decide, in the same branch;
 * the decision notifies the person who asked.
 */
class Notifier
{
    /** Notify every user who has $permission and can open the current branch (the actor excluded). */
    public static function toPermission(string $permission, string $title, string $message, string $type, ?string $link = null): void
    {
        $branchId = app(CurrentBranch::class)->id();
        User::permission($permission)->get()
            ->filter(fn (User $u) => $u->id !== auth()->id() && (! $branchId || $u->canAccessBranch($branchId)))
            ->each(fn (User $u) => self::toUser($u->id, $title, $message, $type, $link));
    }

    public static function toUser(?int $userId, string $title, string $message, string $type, ?string $link = null): void
    {
        if (! $userId || $userId === auth()->id()) {
            return;
        }
        UserNotification::create([
            'user_id' => $userId, 'branch_id' => app(CurrentBranch::class)->id(), 'title' => $title, 'message' => $message,
            'type' => $type, 'link' => $link, 'is_read' => false,
        ]);
    }

    /** Registered in AppServiceProvider. */
    public static function register(): void
    {
        // leave requests (staff or students) waiting for approval
        StaffLeave::created(function (StaffLeave $leave) {
            if ($leave->status !== 'pending') {
                return;
            }
            $who = $leave->staff?->full_name ?? $leave->student?->full_name ?? 'Someone';
            self::toPermission('edit staff leaves', 'Leave request', "{$who} asked for {$leave->leave_type} leave from {$leave->start_date?->format('M d')} to {$leave->end_date?->format('M d')}.", 'leave', '/attendance/leaves');
        });
        StaffLeave::updated(function (StaffLeave $leave) {
            if ($leave->wasChanged('status') && in_array($leave->status, ['approved', 'rejected'], true)) {
                self::toUser($leave->staff?->user_id ?? $leave->student?->user_id, 'Leave ' . $leave->status, "Your leave from {$leave->start_date?->format('M d')} was {$leave->status}.", 'leave', '/attendance/leaves');
            }
        });

        // expenses waiting for approval, and the decision back to whoever entered them
        Expense::created(function (Expense $expense) {
            if ($expense->status === 'pending') {
                self::toPermission('edit finance', 'Expense to approve', "{$expense->title} — $" . number_format((float) $expense->amount, 2), 'expense', '/expenses');
            }
        });
        Expense::updated(function (Expense $expense) {
            if ($expense->wasChanged('status') && in_array($expense->status, ['approved', 'rejected'], true)) {
                self::toUser($expense->created_by, 'Expense ' . $expense->status, "{$expense->title} — $" . number_format((float) $expense->amount, 2) . " was {$expense->status}.", 'expense', '/expenses');
            }
        });
    }
}
