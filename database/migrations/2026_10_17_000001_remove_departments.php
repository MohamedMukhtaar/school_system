<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

/* Departments are removed (not in database/schema.sql): the departments table, staff.department and their permissions. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('departments');
        if (Schema::hasColumn('staff', 'department')) {
            Schema::table('staff', fn (Blueprint $table) => $table->dropColumn('department'));
        }
        Permission::whereIn('name', ['view departments', 'create departments', 'edit departments', 'delete departments'])->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        if (! Schema::hasColumn('staff', 'department')) {
            Schema::table('staff', fn (Blueprint $table) => $table->string('department', 100)->nullable());
        }
        if (! Schema::hasTable('departments')) {
            Schema::create('departments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
                $table->string('name', 100);
                $table->enum('type', ['academic', 'administrative'])->default('academic');
                $table->foreignId('head_staff_id')->nullable()->constrained('staff')->nullOnDelete();
                $table->string('location', 150)->nullable();
                $table->enum('status', ['active', 'inactive'])->default('active');
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->unique(['branch_id', 'name']);
            });
        }
    }
};
