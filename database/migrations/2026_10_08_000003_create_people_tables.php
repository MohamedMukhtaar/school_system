<?php

use App\Support\SqlSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/* schema.sql §3–§6 — responsibles (parents), jobs, staff, buses, students.
   CONFLICT: schema "jobs" clashes with Laravel's queue table "jobs" (0001_01_01_000002),
   so the job positions table is named "job_titles" (same columns). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('responsibles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->unique()->constrained('users')->nullOnDelete(); // parent portal
            $table->string('name', 150);
            $table->string('phone1', 30)->index();
            $table->string('phone2', 30)->nullable();
            $table->enum('state', ['active', 'inactive'])->default('active')->index();
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['branch_id', 'phone1']);   // one parent record per phone in a branch
        });

        Schema::create('job_titles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('title', 150);
            $table->string('department', 100)->nullable();
            $table->decimal('base_salary', 12, 2)->default(0);
            $table->string('description')->nullable();
            $table->timestamps();
            $table->unique(['branch_id', 'title']);
        });
        SqlSchema::check('job_titles', 'chk_job_titles_salary', 'base_salary >= 0');

        Schema::create('staff', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->unique()->constrained('users')->nullOnDelete();
            $table->foreignId('job_id')->nullable()->constrained('job_titles')->nullOnDelete();
            $table->foreignId('address_id')->nullable()->constrained('addresses')->nullOnDelete();
            $table->string('staff_no', 50)->unique();
            $table->enum('staff_type', ['teacher', 'admin', 'accountant', 'librarian', 'driver', 'guard', 'cleaner', 'other'])->default('teacher')->index();
            $table->string('first_name', 100);
            $table->string('last_name', 100);
            $table->enum('gender', ['male', 'female']);
            $table->date('dob')->nullable();
            $table->string('phone', 30)->nullable();
            $table->string('email', 150)->nullable();
            $table->string('photo')->nullable();
            $table->date('joining_date')->nullable();
            $table->decimal('salary', 12, 2)->default(0);
            $table->enum('status', ['active', 'inactive', 'terminated'])->default('active')->index();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['last_name', 'first_name'], 'idx_staff_name');
        });
        SqlSchema::check('staff', 'chk_staff_salary', 'salary >= 0');

        // circular FK (schema PART 2)
        Schema::table('branches', function (Blueprint $table) {
            $table->foreign('manager_staff_id', 'fk_branch_manager')->references('id')->on('staff')->nullOnDelete();
        });

        Schema::create('buses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('driver_staff_id')->nullable()->constrained('staff')->nullOnDelete();
            $table->string('bus_no', 50);
            $table->string('plate_no', 50)->nullable();
            $table->string('model', 100)->nullable();
            $table->integer('capacity')->default(0);
            $table->string('driver_name', 150)->nullable();
            $table->string('driver_phone', 30)->nullable();
            $table->string('assistant_name', 150)->nullable();
            $table->string('assistant_phone', 30)->nullable();
            $table->string('description')->nullable();
            $table->enum('status', ['active', 'maintenance', 'inactive'])->default('active')->index();
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['branch_id', 'bus_no']);
        });
        SqlSchema::check('buses', 'chk_buses_capacity', 'capacity >= 0');

        Schema::create('students', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->unique()->constrained('users')->nullOnDelete();
            $table->foreignId('address_id')->nullable()->constrained('addresses')->nullOnDelete();
            $table->foreignId('responsible_id')->nullable()->constrained('responsibles')->nullOnDelete();
            $table->foreignId('bus_id')->nullable()->constrained('buses')->nullOnDelete();
            $table->string('admission_no', 50)->unique();
            $table->string('first_name', 100);
            $table->string('last_name', 100);
            $table->enum('gender', ['male', 'female']);
            $table->date('dob')->nullable();
            $table->string('pob', 150)->nullable();   // place of birth (student form)
            $table->string('blood_group', 10)->nullable();
            $table->string('phone', 30)->nullable();
            $table->string('email', 150)->nullable();
            $table->string('photo')->nullable();
            $table->string('mother_name', 150)->nullable();
            $table->string('mother_phone', 30)->nullable();
            $table->decimal('bus_fee', 12, 2)->default(0);
            $table->date('admission_date')->nullable();
            $table->enum('status', ['active', 'graduated', 'transferred', 'dropped'])->default('active')->index();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['last_name', 'first_name'], 'idx_students_name');
        });
        SqlSchema::check('students', 'chk_students_bus_fee', 'bus_fee >= 0');
    }

    public function down(): void
    {
        Schema::dropIfExists('students');
        Schema::dropIfExists('buses');
        Schema::table('branches', fn (Blueprint $table) => $table->dropForeign('fk_branch_manager'));
        Schema::dropIfExists('staff');
        Schema::dropIfExists('job_titles');
        Schema::dropIfExists('responsibles');
    }
};
