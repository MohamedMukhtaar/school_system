<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    public function up(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        $permission = Permission::where('name', 'view teacher portal')->where('guard_name', 'web')->first();
        if ($permission) Role::where('name', 'admin')->where('guard_name', 'web')->first()?->givePermissionTo($permission);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $permission = Permission::where('name', 'view teacher portal')->where('guard_name', 'web')->first();
        if ($permission) Role::where('name', 'admin')->where('guard_name', 'web')->first()?->revokePermissionTo($permission);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
