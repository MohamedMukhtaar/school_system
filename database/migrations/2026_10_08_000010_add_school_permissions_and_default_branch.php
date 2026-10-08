<?php

use App\Models\Branch;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Permissions for the school modules + multi-branch, and a default branch so an existing
 * installation keeps working: every user without a branch is placed in "Main Branch".
 *   view|create|edit|delete {students, staff, academics, exams, attendance, transport, finance, payroll}
 *   manage branches    : add / edit branches and decide who can open them
 *   view all branches  : open any branch and the "All branches" view
 */
return new class extends Migration
{
    private function permissions(): array
    {
        $names = ['manage branches', 'view all branches'];
        foreach (config('school.modules') as $module) {
            foreach (['view', 'create', 'edit', 'delete'] as $action) {
                $names[] = "{$action} {$module}";
            }
        }
        return $names;
    }

    public function up(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        foreach ($this->permissions() as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }
        if ($admin = Role::where('name', 'admin')->first()) {
            $admin->givePermissionTo($this->permissions());
        }

        if (! Branch::exists()) {
            $organization = DB::table('organizations')->whereNull('deleted_at')->orderBy('id')->first();
            $branch = Branch::create([
                'organization_id' => $organization?->id,
                'name' => 'Main Branch',
                'code' => 'MAIN',
                'phone' => $organization?->phone,
                'email' => $organization?->email,
                'status' => 'active',
            ]);
            DB::table('users')->whereNull('branch_id')->update(['branch_id' => $branch->id]);
            $rows = DB::table('users')->pluck('id')->map(fn ($id) => [
                'user_id' => $id, 'branch_id' => $branch->id, 'is_primary' => true, 'joined_at' => now()->toDateString(),
                'created_at' => now(), 'updated_at' => now(),
            ])->all();
            DB::table('user_branch')->insertOrIgnore($rows);
        }
    }

    public function down(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        Permission::whereIn('name', $this->permissions())->delete();
    }
};
