<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    public function up(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        $role = Role::where('name', 'teacher')->where('guard_name', 'web')->first();
        $permission = Permission::where('name', 'view notices')->where('guard_name', 'web')->first();
        if ($role && $permission) $role->revokePermissionTo($permission);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        $role = Role::where('name', 'teacher')->where('guard_name', 'web')->first();
        $permission = Permission::where('name', 'view notices')->where('guard_name', 'web')->first();
        if ($role && $permission) $role->givePermissionTo($permission);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
