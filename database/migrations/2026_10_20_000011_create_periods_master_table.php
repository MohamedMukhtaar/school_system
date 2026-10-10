<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('periods', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 50);
            $table->integer('period_no');
            $table->time('start_time');
            $table->time('end_time');
            $table->enum('type', ['lesson', 'break'])->default('lesson');
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['branch_id', 'period_no']);
            $table->unique(['branch_id', 'name']);
        });

        $defaults = [
            ['Period 1', 1, '07:30:00', '08:15:00', 'lesson'], ['Period 2', 2, '08:15:00', '09:00:00', 'lesson'],
            ['Period 3', 3, '09:00:00', '09:45:00', 'lesson'], ['Break', 4, '09:45:00', '10:05:00', 'break'],
            ['Period 4', 5, '10:05:00', '10:50:00', 'lesson'], ['Period 5', 6, '10:50:00', '11:35:00', 'lesson'],
            ['Period 6', 7, '11:35:00', '12:20:00', 'lesson'],
        ];
        foreach (DB::table('branches')->pluck('id') as $branchId) {
            foreach ($defaults as [$name, $number, $start, $end, $type]) {
                DB::table('periods')->insert(['branch_id' => $branchId, 'name' => $name, 'period_no' => $number, 'start_time' => $start, 'end_time' => $end, 'type' => $type, 'status' => 'active', 'created_at' => now(), 'updated_at' => now()]);
            }
        }
        Schema::table('timetable', fn (Blueprint $table) => $table->foreign(['branch_id', 'period_no'], 'fk_timetable_period')->references(['branch_id', 'period_no'])->on('periods')->restrictOnDelete());

        $names = collect(['view', 'create', 'edit', 'delete'])->map(fn ($action) => "{$action} periods")->all();
        foreach ($names as $name) Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        Role::where('name', 'admin')->first()?->givePermissionTo($names);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Schema::table('timetable', fn (Blueprint $table) => $table->dropForeign('fk_timetable_period'));
        Schema::dropIfExists('periods');
    }
};
