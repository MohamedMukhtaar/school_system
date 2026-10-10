<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        $resources = ['class form masters', 'class leaders'];
        $permissions = collect($resources)->flatMap(fn ($resource) => collect(['view', 'create', 'edit', 'delete'])
            ->map(fn ($action) => "{$action} {$resource}"))->all();
        foreach ($permissions as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }
        if ($admin = Role::where('name', 'admin')->first()) {
            $admin->givePermissionTo($permissions);
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // Shared permissions are intentionally retained on rollback.
    }
};
