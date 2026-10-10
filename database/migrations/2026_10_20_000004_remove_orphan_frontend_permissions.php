<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    private function visibleResources(): array
    {
        return [
            'users', 'roles', 'organizations', 'students', 'responsibles', 'addresses', 'staff',
            'academic years', 'terms', 'levels', 'classes', 'subjects', 'rooms', 'shifts',
            'student enrollments', 'transfers', 'teacher classes', 'timetable',
            'student attendance', 'staff attendance', 'staff leaves', 'exams', 'exam schedules',
            'exam seating', 'exam attendance', 'results', 'report cards', 'certificates', 'notices',
            'accounts', 'account transfers', 'other income', 'fee types', 'charges', 'receipts', 'fee structures',
            'discount schemes', 'student discounts', 'tax rules', 'expenses', 'expense categories',
            'expense payments', 'payroll',
        ];
    }

    public function up(): void
    {
        $allowed = collect($this->visibleResources())
            ->flatMap(fn (string $resource) => collect(['view', 'create', 'edit', 'delete'])->map(fn (string $action) => "{$action} {$resource}"))
            ->merge([
                'view dashboard', 'view reports', 'view logs', 'view trash items',
                'manage settings', 'manage branches', 'view all branches',
                'view pricing', 'edit pricing', 'manage pricing',
            ])->all();

        Permission::whereNotIn('name', $allowed)->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // Orphan permissions intentionally stay removed.
    }
};
