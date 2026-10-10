<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    public function up(): void
    {
        $names = [
            'view dashboard',
            'view staff',
            'view academic years', 'view terms', 'view classes', 'view subjects',
            'view students', 'view student enrollments', 'view teacher classes', 'view timetable',
            'view student attendance', 'create student attendance', 'edit student attendance',
            'view exams', 'view exam schedules',
            'view results', 'create results', 'edit results',
            'view notices',
            'view staff leaves', 'create staff leaves',
        ];

        foreach ($names as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }

        $role = Role::firstOrCreate(['name' => 'teacher', 'guard_name' => 'web']);
        $role->syncPermissions($names);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // Keep the Teacher role; remove only the permissions added by this expansion.
        $role = Role::where('name', 'teacher')->where('guard_name', 'web')->first();
        if ($role) {
            $role->syncPermissions([
                'view dashboard', 'view academic years', 'view terms', 'view classes', 'view subjects',
                'view students', 'view student enrollments', 'view teacher classes', 'view timetable',
                'view student attendance', 'create student attendance', 'edit student attendance',
            ]);
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
