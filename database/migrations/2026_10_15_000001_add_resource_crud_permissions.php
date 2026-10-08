<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    private function names(): array
    {
        $names = [];
        foreach (config('school.resources') as $slug => $resource) {
            $label = str_replace('-', ' ', $slug);
            foreach (['view', 'create', 'edit', 'delete'] as $action) $names[] = "$action $label";
        }
        return array_values(array_unique($names));
    }

    public function up(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        foreach ($this->names() as $name) Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        if ($admin = Role::where('name', 'admin')->first()) $admin->givePermissionTo($this->names());
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Permission::whereIn('name', $this->names())->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
