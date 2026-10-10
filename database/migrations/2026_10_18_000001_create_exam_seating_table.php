<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/* Exam seating: the room (and seat) of every student for one exam. Filled by POST /school/exams/{id}/seating. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('exam_seating')) {
            Schema::create('exam_seating', function (Blueprint $table) {
                $table->id();
                $table->foreignId('exam_id')->constrained('exams')->cascadeOnDelete();
                $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
                $table->foreignId('class_id')->nullable()->constrained('classes')->nullOnDelete();
                $table->foreignId('room_id')->constrained('rooms')->restrictOnDelete();
                $table->unsignedSmallInteger('seat_no');
                $table->timestamps();
                $table->unique(['exam_id', 'student_id']);
                $table->unique(['exam_id', 'room_id', 'seat_no']);
            });
        }
        $names = ['view exam seating', 'create exam seating', 'edit exam seating', 'delete exam seating'];
        foreach ($names as $name) Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        if ($admin = Role::where('name', 'admin')->first()) $admin->givePermissionTo($names);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Schema::dropIfExists('exam_seating');
        Permission::whereIn('name', ['view exam seating', 'create exam seating', 'edit exam seating', 'delete exam seating'])->delete();
    }
};
