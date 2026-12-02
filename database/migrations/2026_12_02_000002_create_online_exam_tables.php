<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('online_exams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            // An online paper is part of an existing school examination, not a separate marks ledger.
            $table->foreignId('exam_id')->constrained('exams')->restrictOnDelete();
            $table->foreignId('class_id')->constrained('classes')->restrictOnDelete();
            $table->foreignId('subject_id')->constrained('subjects')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->string('title', 180);
            $table->text('instructions')->nullable();
            $table->dateTime('opens_at')->nullable();
            $table->dateTime('closes_at')->nullable();
            $table->unsignedInteger('duration_minutes')->default(30);
            $table->decimal('total_marks', 8, 2)->default(0);
            $table->decimal('pass_marks', 8, 2)->default(0);
            $table->enum('status', ['draft', 'published', 'closed'])->default('draft')->index();
            $table->boolean('show_result')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['branch_id', 'status', 'opens_at']);
            $table->index(['exam_id', 'class_id', 'subject_id']);
        });

        Schema::create('online_exam_questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('online_exam_id')->constrained('online_exams')->cascadeOnDelete();
            $table->text('question');
            $table->enum('type', ['multiple_choice', 'true_false'])->default('multiple_choice');
            $table->json('options');
            // The correct answer is intentionally never returned by student endpoints.
            $table->string('correct_answer', 500);
            $table->decimal('marks', 8, 2)->default(1);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
            $table->index(['online_exam_id', 'sort_order']);
        });

        Schema::create('online_exam_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('online_exam_id')->constrained('online_exams')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->enum('status', ['in_progress', 'submitted', 'expired'])->default('in_progress')->index();
            $table->dateTime('started_at')->nullable();
            $table->dateTime('submitted_at')->nullable();
            $table->decimal('score', 8, 2)->default(0);
            $table->decimal('total_marks', 8, 2)->default(0);
            $table->decimal('percentage', 6, 2)->default(0);
            $table->foreignId('result_id')->nullable()->constrained('results')->nullOnDelete();
            $table->timestamps();
            $table->unique(['online_exam_id', 'student_id']);
            $table->index(['student_id', 'status']);
        });

        Schema::create('online_exam_answers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('online_exam_attempt_id')->constrained('online_exam_attempts')->cascadeOnDelete();
            $table->foreignId('online_exam_question_id')->constrained('online_exam_questions')->cascadeOnDelete();
            $table->string('answer', 500)->nullable();
            $table->boolean('is_correct')->default(false);
            $table->decimal('marks_awarded', 8, 2)->default(0);
            $table->timestamps();
            $table->unique(['online_exam_attempt_id', 'online_exam_question_id'], 'uq_online_exam_answer');
        });

        $permissions = ['view online exams', 'manage online exams', 'take online exams', 'view own results'];
        foreach ($permissions as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }
        Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web'])->givePermissionTo($permissions);
        Role::firstOrCreate(['name' => 'teacher', 'guard_name' => 'web'])->givePermissionTo(['view online exams', 'manage online exams']);
        Role::firstOrCreate(['name' => 'student', 'guard_name' => 'web'])->givePermissionTo(['take online exams', 'view own results']);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Schema::dropIfExists('online_exam_answers');
        Schema::dropIfExists('online_exam_attempts');
        Schema::dropIfExists('online_exam_questions');
        Schema::dropIfExists('online_exams');

        foreach (['view online exams', 'manage online exams', 'take online exams', 'view own results'] as $name) {
            Permission::where('name', $name)->where('guard_name', 'web')->delete();
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
