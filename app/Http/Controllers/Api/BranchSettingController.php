<?php

namespace App\Http\Controllers\Api;

use App\Models\BranchSetting;
use App\Models\GradingScale;
use App\Support\CurrentBranch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Key / value settings of the current branch (table branch_settings; branch_id NULL = every branch).
 * Values are JSON. Keys ending in ".secret" (e.g. "waafi.secret") are write-only: they are never sent back,
 * the list only says that a value is set.
 */
class BranchSettingController extends BaseController
{
    /** GET /school/settings → { key: value }; the branch value wins over the global one. */
    public function list(Request $request)
    {
        $branchId = app(CurrentBranch::class)->id();
        $rows = BranchSetting::query()
            ->where(fn ($q) => $q->whereNull('branch_id')->when($branchId, fn ($b) => $b->orWhere('branch_id', $branchId)))
            ->orderByRaw('branch_id IS NULL DESC')   // global first, branch overrides it
            ->get();
        $settings = [];
        foreach ($rows as $row) {
            if (str_starts_with($row->key, 'waafi') && ! $request->user()->can('manage payment gateway')) {
                continue;
            }
            $settings[$row->key] = str_ends_with($row->key, '.secret') ? ['is_set' => filled($row->value)] : $this->decode($row->value);
        }
        return $this->successResponse($settings, 'Settings retrieved successfully');
    }

    /** PUT /school/settings/{key}  { value: any, global?: bool } */
    public function save(Request $request, string $key)
    {
        abort_unless($request->user()->can('manage settings'), 403, 'You need the "manage settings" permission.');
        if (str_starts_with($key, 'waafi')) {
            abort_unless($request->user()->can('manage payment gateway'), 403, 'You need the "manage payment gateway" permission.');
        }
        abort_unless(preg_match('/^[A-Za-z0-9_.\-]{1,100}$/', $key), 422, 'Invalid setting name.');
        $global = $request->boolean('global');
        $branchId = $global ? null : app(CurrentBranch::class)->id();
        abort_if(! $global && ! $branchId, 422, 'Choose a branch first.');

        $value = $request->input('value');
        $stored = str_ends_with($key, '.secret') ? encrypt(json_encode($value)) : json_encode($value);
        $setting = BranchSetting::query()->where('key', $key)
            ->where(fn ($q) => $branchId ? $q->where('branch_id', $branchId) : $q->whereNull('branch_id'))
            ->first() ?? new BranchSetting(['key' => $key, 'branch_id' => $branchId]);
        $old = $setting->value;
        $setting->value = $stored;
        $setting->save();
        $this->logActivity("Setting {$key} was changed", $setting, str_ends_with($key, '.secret') ? [] : ['old' => $this->decode($old), 'new' => $value], 'updated');
        return $this->successResponse(str_ends_with($key, '.secret') ? ['is_set' => filled($value)] : $value, 'Setting saved');
    }

    /** Read a secret on the server side (e.g. the WAAFI API key). */
    public static function secret(string $key): mixed
    {
        $branchId = app(CurrentBranch::class)->id();
        $value = BranchSetting::query()->where('key', $key)->where(fn ($q) => $q->where('branch_id', $branchId)->orWhereNull('branch_id'))
            ->orderByDesc('branch_id')->value('value');
        return $value ? json_decode(decrypt($value), true) : null;
    }

    /** PUT /school/grading-scales/replace  { name?: "Standard", bands: [{grade,min_percent,max_percent,points,remarks,is_pass}] } */
    public function replaceGrades(Request $request)
    {
        abort_unless($request->user()->can('manage settings'), 403, 'You need the "manage settings" permission.');
        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:100'],
            'bands' => ['required', 'array', 'min:1'],
            'bands.*.grade' => ['required', 'string', 'max:10', 'distinct'],
            'bands.*.min_percent' => ['required', 'numeric', 'between:0,100'],
            'bands.*.max_percent' => ['required', 'numeric', 'between:0,100'],
            'bands.*.points' => ['nullable', 'numeric', 'min:0'],
            'bands.*.remarks' => ['nullable', 'string', 'max:100'],
            'bands.*.is_pass' => ['nullable', 'boolean'],
        ]);
        $branchId = app(CurrentBranch::class)->id();
        abort_unless($branchId, 422, 'Choose a branch first.');
        $name = $data['name'] ?? 'Standard';
        $bands = collect($data['bands'])->sortByDesc('min_percent')->values();
        foreach ($bands as $i => $band) {
            abort_if($band['min_percent'] > $band['max_percent'], 422, "{$band['grade']}: the minimum is above the maximum.");
            $next = $bands[$i + 1] ?? null;
            if ($next && $next['max_percent'] >= $band['min_percent']) {
                abort(422, "{$band['grade']} overlaps {$next['grade']}.");
            }
        }

        DB::transaction(function () use ($bands, $branchId, $name) {
            $keep = [];
            foreach ($bands as $i => $band) {
                $row = GradingScale::updateOrCreate(
                    ['branch_id' => $branchId, 'name' => $name, 'grade' => $band['grade']],
                    [
                        'min_percent' => $band['min_percent'], 'max_percent' => $band['max_percent'], 'points' => $band['points'] ?? 0,
                        'remarks' => $band['remarks'] ?? null, 'is_pass' => $band['is_pass'] ?? ($band['points'] ?? 0) > 0,
                        'order_no' => $i + 1, 'status' => 'active',
                    ]
                );
                $keep[] = $row->id;
            }
            // grades still used by an exam setting are switched off instead of removed
            GradingScale::where('name', $name)->whereNotIn('id', $keep)->get()->each(function (GradingScale $old) {
                try {
                    $old->delete();
                } catch (\Illuminate\Database\QueryException) {
                    $old->update(['status' => 'inactive']);
                }
            });
        });
        $this->logActivity('Grading system was changed', new GradingScale, ['bands' => $bands], 'updated');
        return $this->successResponse(GradingScale::where('name', $name)->where('status', 'active')->orderByDesc('min_percent')->with('editor:id,name')->get(), 'Grading system saved');
    }

    private function decode(?string $value): mixed
    {
        if ($value === null) {
            return null;
        }
        $decoded = json_decode($value, true);
        return json_last_error() === JSON_ERROR_NONE ? $decoded : $value;
    }
}
