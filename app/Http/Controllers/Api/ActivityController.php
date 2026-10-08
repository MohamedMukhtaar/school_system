<?php

namespace App\Http\Controllers\Api;

use App\Support\CurrentBranch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Spatie\Activitylog\Models\Activity;

/**
 * Activity Logs and Trash, read from the activity log the server keeps for every change
 * (who, what, when, old / new values, IP address, branch and the reason given for a delete).
 */
class ActivityController extends BaseController
{
    /** Entries of the current branch, plus system-wide ones (users, roles, settings). */
    private function scoped(): Builder
    {
        $branchId = app(CurrentBranch::class)->id();
        return Activity::query()->when($branchId, fn ($q) => $q->where(fn ($w) => $w->where('branch_id', $branchId)->orWhereNull('branch_id')));
    }

    /** GET /school/activity?search=&module=&event=&from=&to=&per_page= */
    public function activity(Request $request)
    {
        abort_unless($request->user()->can('view logs'), 403, 'You need the "view logs" permission.');
        $query = $this->scoped()->with('causer:id,name')->latest('id')
            ->when($request->input('module'), fn ($q, $m) => $q->where('log_name', $m))
            ->when($request->input('event'), fn ($q, $e) => $q->where('event', $e))
            ->when($request->input('from'), fn ($q, $d) => $q->whereDate('created_at', '>=', $d))
            ->when($request->input('to'), fn ($q, $d) => $q->whereDate('created_at', '<=', $d))
            ->when($request->input('search'), fn ($q, $s) => $q->where(fn ($w) => $w->where('description', 'like', "%{$s}%")->orWhere('log_name', 'like', "%{$s}%")
                ->orWhereHasMorph('causer', '*', fn ($c) => $c->where('name', 'like', "%{$s}%"))));
        $page = $query->paginate(min(100, (int) $request->input('per_page', 25)));
        return response()->json([
            'success' => true,
            'data' => collect($page->items())->map(fn (Activity $a) => $this->present($a)),
            'modules' => $this->scoped()->whereNotNull('log_name')->distinct()->orderBy('log_name')->pluck('log_name'),
            'pagination' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    /** GET /school/trash — deleted records with the reason; restorable when the record is still in the bin. */
    public function trash(Request $request)
    {
        abort_unless($request->user()->can('view trash items'), 403, 'You need the "view trash items" permission.');
        $rows = $this->scoped()->with('causer:id,name')->where('event', 'deleted')->latest('id')->limit(1000)->get()
            ->reject(fn (Activity $a) => ($a->properties['dismissed'] ?? false) === true)
            // a record deleted, restored and deleted again shows once (its latest delete)
            ->unique(fn (Activity $a) => $a->subject_type && $a->subject_id ? $a->subject_type . '#' . $a->subject_id : 'activity#' . $a->id)
            ->map(function (Activity $a) {
                $row = $this->present($a);
                $record = $this->trashedRecord($a);
                // a soft-deleted record that has since been restored is no longer in the trash
                if ($record === false) {
                    return null;
                }
                $row['restorable'] = $record instanceof Model;
                return $row;
            })->filter()->values();
        return $this->successResponse($rows, 'Trash retrieved successfully');
    }

    /** POST /school/trash/{activity}/restore */
    public function restoreItem(Request $request, $activityId)
    {
        abort_unless($request->user()->can('view trash items'), 403, 'You need the "view trash items" permission.');
        $activity = $this->scoped()->where('event', 'deleted')->findOrFail($activityId);
        $record = $this->trashedRecord($activity);
        abort_unless($record instanceof Model, 422, 'This record was removed for good and cannot be restored.');
        try {
            $record->restore();
        } catch (QueryException) {
            abort(422, 'This record cannot be restored because a record with the same name or number exists now.');
        }
        $this->logActivity(class_basename($record) . ' was restored from the trash', $record, ['attributes' => $record->getAttributes()], 'restored');
        return $this->successResponse(null, 'Record restored');
    }

    /** DELETE /school/trash/{activity} — remove for good (records still used elsewhere stay, but leave the trash list). */
    public function purge(Request $request, $activityId)
    {
        abort_unless($request->user()->can('view trash items'), 403, 'You need the "view trash items" permission.');
        $activity = $this->scoped()->where('event', 'deleted')->findOrFail($activityId);
        $record = $this->trashedRecord($activity);
        if ($record instanceof Model) {
            try {
                $record->forceDelete();
            } catch (QueryException) {
                abort(422, 'This record is still used by other records (payments, results …) and cannot be removed for good. Restore it or leave it in the trash.');
            }
        }
        $activity->properties = $activity->properties->merge(['dismissed' => true]);
        $activity->save();
        $this->logActivity('Trash item removed for good', null, ['activity_id' => $activity->id, 'subject' => $activity->subject_type . '#' . $activity->subject_id], 'purged');
        return $this->noContentResponse('Removed permanently');
    }

    /** The soft-deleted model behind a "deleted" entry: Model = still in the bin, null = removed for good, false = restored. */
    private function trashedRecord(Activity $activity): Model|null|false
    {
        $class = $activity->subject_type;
        if (! $class || ! class_exists($class) || ! in_array(SoftDeletes::class, class_uses_recursive($class), true)) {
            return null;
        }
        $query = $class::withTrashed();
        if (method_exists($class, 'bootBelongsToBranch')) {
            $query->withoutGlobalScope('branch');
        }
        $record = $query->find($activity->subject_id);
        if (! $record) {
            return null;
        }
        return $record->trashed() ? $record : false;
    }

    private function present(Activity $a): array
    {
        $props = $a->properties ?? collect();
        $old = (array) ($props['old'] ?? []);
        $new = (array) ($props['attributes'] ?? $props['new'] ?? []);
        $record = $old ?: $new;
        $changes = [];
        foreach ($new as $key => $value) {
            if (in_array($key, ['updated_at', 'created_at', 'updated_by', 'password', 'remember_token'], true) || ! array_key_exists($key, $old)) {
                continue;
            }
            if (! $this->same($old[$key], $value)) {
                $changes[] = ['field' => Str::headline($key), 'old' => $this->short($old[$key]), 'new' => $this->short($value)];
            }
        }
        return [
            'id' => $a->id,
            'module' => Str::headline($a->log_name ?: class_basename((string) $a->subject_type)),
            'event' => $a->event ?: 'other',
            'description' => $a->description,
            'type' => Str::headline(class_basename((string) $a->subject_type) ?: ($a->log_name ?? '')),
            'record_id' => $record['admission_no'] ?? $record['staff_no'] ?? $record['charge_no'] ?? $record['receipt_no'] ?? $record['expense_no'] ?? $record['payroll_no'] ?? $record['code'] ?? $record['reference_no'] ?? ($a->subject_id ? (string) $a->subject_id : ''),
            'record_name' => $this->recordName($record),
            'changes' => $changes,
            'reason' => $props['reason'] ?? null,
            'user' => $a->causer?->name ?? 'System',
            'ip' => $a->ip_address ?? ($props['ip'] ?? null),
            'date' => optional($a->created_at)->toIso8601String(),
        ];
    }

    private function recordName(array $r): string
    {
        if (! empty($r['first_name'])) {
            return trim($r['first_name'] . ' ' . ($r['last_name'] ?? ''));
        }
        foreach (['name', 'title', 'account_name', 'payee', 'source', 'key', 'district'] as $key) {
            if (! empty($r[$key]) && is_scalar($r[$key])) {
                return (string) $r[$key];
            }
        }
        return '';
    }

    /** true / 1, "88.00" / 88 and null / "" count as the same value. */
    private function same(mixed $a, mixed $b): bool
    {
        $norm = function ($v) {
            if (is_bool($v)) {
                return $v ? '1' : '0';
            }
            if (is_numeric($v)) {
                return (string) (float) $v;
            }
            if ($v === null || $v === '') {
                return '';
            }
            if (is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2}/', $v)) {
                return substr($v, 0, 10);   // a date with or without its time part
            }
            return is_scalar($v) ? (string) $v : json_encode($v);
        };
        return $norm($a) === $norm($b);
    }

    private function short(mixed $value): string
    {
        $text = is_scalar($value) || $value === null ? (string) ($value ?? '—') : json_encode($value);
        return Str::limit($text === '' ? '—' : $text, 60);
    }
}
