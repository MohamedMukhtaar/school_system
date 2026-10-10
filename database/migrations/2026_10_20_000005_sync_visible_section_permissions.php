<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    public function up(): void
    {
        $resources = [
            'users', 'roles', 'students', 'responsibles', 'addresses', 'staff',
            'academic years', 'terms', 'levels', 'classes', 'subjects', 'rooms', 'shifts',
            'student enrollments', 'transfers', 'teacher classes', 'timetable',
            'student attendance', 'staff attendance', 'staff leaves', 'exams', 'exam schedules',
            'exam seating', 'exam attendance', 'results', 'report cards', 'certificates', 'notices',
            'accounts', 'account transfers', 'other income', 'fee types', 'charges', 'receipts',
            'fee structures', 'discount schemes', 'student discounts', 'tax rules',
            'expenses', 'expense categories', 'expense payments', 'payroll',
        ];
        $names = collect($resources)
            ->flatMap(fn (string $resource) => collect(['view', 'create', 'edit', 'delete'])->map(fn (string $action) => "{$action} {$resource}"))
            ->all();

        foreach ($names as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }
        if ($admin = Role::where('name', 'admin')->first()) {
            $admin->givePermissionTo($names);
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // These permissions are shared with existing installations and are kept on rollback.
    }
};
