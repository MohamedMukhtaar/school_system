<?php

namespace App\Services;

use App\Models\BranchSetting;
use App\Support\CurrentBranch;
use Illuminate\Database\Eloquent\Model;

/**
 * Generates reference numbers (STU-2026-001, INV-2026-0001, RCPT-0001 …) so codes are never typed by hand.
 * Rules come from config('school.numbering'), overridden per branch by branch_settings key "numbering.{Rule}"
 * (JSON: {"prefix":"STU","format":"{P}-{Y}-{SEQ}","digits":3}). Numbers are unique across all branches.
 */
class ReferenceNumber
{
    public static function rule(string $rule): array
    {
        $default = config("school.numbering.{$rule}", ['prefix' => strtoupper(substr($rule, 0, 3)), 'format' => '{P}-{Y}-{SEQ}', 'digits' => 4]);
        $branchId = app(CurrentBranch::class)->id();
        $stored = BranchSetting::query()
            ->where('key', "numbering.{$rule}")
            ->where(fn ($q) => $q->where('branch_id', $branchId)->orWhereNull('branch_id'))
            ->orderByDesc('branch_id')
            ->value('value');
        $custom = $stored ? json_decode($stored, true) : null;
        if (! is_array($custom)) {
            $custom = self::fromScreen($rule, $branchId);
        }
        return is_array($custom) ? array_merge($default, $custom) : $default;
    }

    /**
     * Settings → Numbering & References saves one "numbering" value:
     * { rows: [[name, prefix, "Year + Sequence" | "Sequence Only" | "Year + Month + Sequence", padding], …], enabled: { name: bool } }
     */
    private static function fromScreen(string $rule, ?int $branchId): ?array
    {
        $stored = BranchSetting::query()->where('key', 'numbering')
            ->where(fn ($q) => $q->where('branch_id', $branchId)->orWhereNull('branch_id'))
            ->orderByDesc('branch_id')->value('value');
        $screen = $stored ? json_decode($stored, true) : null;
        $row = collect($screen['rows'] ?? [])->first(fn ($r) => ($r[0] ?? null) === $rule);
        if (! $row || (($screen['enabled'][$rule] ?? true) === false)) {
            return null;
        }
        $format = match ($row[2] ?? '') {
            'Sequence Only' => '{P}-{SEQ}',
            'Year + Month + Sequence' => '{P}-{Y}-{M}-{SEQ}',
            default => '{P}-{Y}-{SEQ}',
        };
        return array_filter(['prefix' => $row[1] ?? null, 'format' => $format, 'digits' => max(2, min(8, (int) ($row[3] ?? 3)))]);
    }

    /** Next free number for $column on $model, e.g. next(Student::class, 'admission_no', 'Student'). */
    public static function next(string|Model $model, string $column, string $rule, ?\DateTimeInterface $date = null): string
    {
        $model = is_string($model) ? new $model : $model;
        $rule = self::rule($rule);
        $date ??= now();
        $stem = strtr($rule['format'], ['{P}' => $rule['prefix'], '{Y}' => $date->format('Y'), '{M}' => $date->format('m')]);
        [$before] = explode('{SEQ}', $stem . '{SEQ}');
        $before = str_replace('{SEQ}', '', $before);

        $query = $model->newQueryWithoutScopes()->where($column, 'like', $before . '%');
        $last = 0;
        foreach ($query->pluck($column) as $value) {
            $tail = substr((string) $value, strlen($before));
            if (ctype_digit($tail)) {
                $last = max($last, (int) $tail);
            }
        }
        return str_replace('{SEQ}', str_pad((string) ($last + 1), (int) $rule['digits'], '0', STR_PAD_LEFT), $stem);
    }
}
