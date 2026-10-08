<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Pricing Engine permissions.
 *  - view pricing   : open the Pricing Engine and see prices
 *  - edit pricing   : change discount & scholarship rules, tax and discount limits
 *  - manage pricing : give or end a student's discount (e.g. principal, accountant)
 */
return new class extends Migration
{
    private array $permissions = ['view pricing', 'edit pricing', 'manage pricing'];

    public function up(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        foreach ($this->permissions as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }

        // Admin keeps every permission
        if ($admin = Role::where('name', 'admin')->first()) {
            $admin->givePermissionTo($this->permissions);
        }
    }

    public function down(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        Permission::whereIn('name', $this->permissions)->delete();
    }
};
