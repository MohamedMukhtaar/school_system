<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    public function up(): void
    {
        $role = Role::where('name', 'teacher')->where('guard_name', 'web')->first();
        if (! $role) return;
        foreach (['view staff leaves', 'create staff leaves'] as $name) {
            $role->givePermissionTo(Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']));
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $role = Role::where('name', 'teacher')->where('guard_name', 'web')->first();
        if ($role) $role->revokePermissionTo(['view staff leaves', 'create staff leaves']);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
