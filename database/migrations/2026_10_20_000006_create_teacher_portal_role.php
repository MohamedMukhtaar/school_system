<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    public function up(): void
    {
        $names = [
            'view dashboard', 'view academic years', 'view terms', 'view classes', 'view subjects',
            'view students', 'view student enrollments', 'view teacher classes', 'view timetable',
            'view student attendance', 'create student attendance', 'edit student attendance',
        ];
        foreach ($names as $name) Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'teacher', 'guard_name' => 'web'])->syncPermissions($names);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Role::where('name', 'teacher')->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
