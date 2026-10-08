<?php

use App\Support\SqlSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/* schema.sql §9–§12 — syllabus, lesson activities, rooms, grading scales, exams, timetable. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('syllabus', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('subject_id')->constrained('subjects')->restrictOnDelete();
            $table->unsignedBigInteger('class_id');
            $table->unsignedBigInteger('academic_year_id');
            $table->foreignId('term_id')->nullable()->constrained('terms')->nullOnDelete();
            $table->string('title', 200);
            $table->text('description')->nullable();
            $table->string('file_path')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unsignedBigInteger('term_key')->default(0);   // helper, filled by trigger
            $table->unique(['subject_id', 'class_id', 'academic_year_id', 'term_key'], 'uq_syllabus');
            $table->foreign('academic_year_id')->references('id')->on('academic_years')->restrictOnDelete();
            $table->foreign(['class_id', 'academic_year_id'])->references(['id', 'academic_year_id'])->on('classes')->restrictOnDelete();
        });

        Schema::create('staff_syllabus', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->foreignId('syllabus_id')->constrained('syllabus')->cascadeOnDelete();
            $table->decimal('progress_percent', 5, 2)->default(0);
            $table->enum('status', ['active', 'completed', 'paused'])->default('active');
            $table->timestamps();
            $table->unique(['staff_id', 'syllabus_id']);
        });
        SqlSchema::check('staff_syllabus', 'chk_staff_syllabus_progress', 'progress_percent BETWEEN 0 AND 100');

        Schema::create('lesson_activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('syllabus_id')->constrained('syllabus')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->string('title', 200);
            $table->text('description')->nullable();
            $table->date('activity_date')->nullable();
            $table->decimal('max_marks', 6, 2)->default(100);
            $table->timestamps();
        });
        SqlSchema::check('lesson_activities', 'chk_lesson_activities_max', 'max_marks > 0');

        Schema::create('activity_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('activity_id')->constrained('lesson_activities')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->decimal('marks', 6, 2)->default(0);
            $table->string('grade', 10)->nullable();
            $table->string('remarks')->nullable();
            $table->timestamps();
            $table->unique(['activity_id', 'student_id']);
        });
        SqlSchema::check('activity_results', 'chk_activity_results_marks', 'marks >= 0');

        // ---- §10 rooms & grading
        Schema::create('rooms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 100);
            $table->enum('type', ['classroom', 'lab', 'hall', 'library'])->default('classroom');
            $table->integer('capacity')->default(0);
            $table->enum('status', ['available', 'maintenance', 'inactive'])->default('available');
            $table->string('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['branch_id', 'name']);
        });
        SqlSchema::check('rooms', 'chk_rooms_capacity', 'capacity >= 0');

        Schema::create('grading_scales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 100)->default('Standard');
            $table->string('grade', 10);
            $table->decimal('min_percent', 5, 2);
            $table->decimal('max_percent', 5, 2);
            $table->decimal('points', 4, 2)->default(0);
            $table->string('remarks', 100)->nullable();
            $table->boolean('is_pass')->default(true);
            $table->integer('order_no')->default(0);
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['branch_id', 'name', 'grade']);
            $table->index(['branch_id', 'name', 'min_percent'], 'idx_gs_branch_name');
        });
        SqlSchema::checks('grading_scales', [
            'chk_gs_points' => 'points >= 0',
            'chk_gs_range' => 'min_percent >= 0 AND max_percent <= 100 AND min_percent <= max_percent',
        ]);

        // ---- §11 exams
        Schema::create('exams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('academic_year_id')->constrained('academic_years')->restrictOnDelete();
            $table->foreignId('term_id')->nullable()->constrained('terms')->nullOnDelete();
            $table->string('code', 50)->nullable()->unique();   // generated (EXM-2026-001)
            $table->string('name', 150);
            $table->enum('type', ['midterm', 'final', 'quiz', 'monthly', 'mock'])->default('midterm');
            $table->date('start_date');
            $table->date('end_date');
            $table->enum('status', ['scheduled', 'ongoing', 'completed', 'cancelled'])->default('scheduled')->index();
            $table->text('description')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['id', 'academic_year_id']);
        });
        SqlSchema::check('exams', 'chk_exams_dates', 'end_date >= start_date');

        Schema::create('exam_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exam_id')->unique()->constrained('exams')->cascadeOnDelete();
            $table->decimal('max_mark', 6, 2)->default(100);
            $table->decimal('pass_mark', 6, 2)->default(50);
            $table->decimal('weight_percent', 5, 2)->default(100);
            $table->foreignId('grading_scale_id')->nullable()->constrained('grading_scales')->nullOnDelete();
            $table->timestamps();
        });
        SqlSchema::checks('exam_settings', [
            'chk_es_marks' => 'max_mark > 0 AND pass_mark >= 0 AND pass_mark <= max_mark',
            'chk_es_weight' => 'weight_percent BETWEEN 0 AND 100',
        ]);

        Schema::create('exam_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exam_id')->constrained('exams')->cascadeOnDelete();
            $table->foreignId('class_id')->constrained('classes')->restrictOnDelete();
            $table->foreignId('subject_id')->constrained('subjects')->restrictOnDelete();
            $table->foreignId('room_id')->nullable()->constrained('rooms')->nullOnDelete();
            $table->date('exam_date')->index('idx_esch_date');
            $table->time('start_time');
            $table->time('end_time');
            $table->enum('status', ['scheduled', 'ongoing', 'completed', 'cancelled'])->default('scheduled');
            $table->string('notes')->nullable();
            $table->timestamps();
            $table->unique(['exam_id', 'class_id', 'subject_id']);
            $table->index(['room_id', 'exam_date'], 'idx_esch_room_date');
            $table->index(['class_id', 'exam_date'], 'idx_esch_class_date');
        });
        SqlSchema::check('exam_schedules', 'chk_esch_time', 'end_time > start_time');

        Schema::create('exam_invigilators', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exam_schedule_id')->constrained('exam_schedules')->cascadeOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->enum('role', ['main', 'assistant'])->default('main');
            $table->timestamps();
            $table->unique(['exam_schedule_id', 'staff_id']);
        });

        // ---- §12 timetable
        Schema::create('timetable', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->unsignedBigInteger('academic_year_id');
            $table->foreignId('term_id')->nullable()->constrained('terms')->nullOnDelete();
            $table->unsignedBigInteger('class_id');
            $table->foreignId('subject_id')->constrained('subjects')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->foreignId('room_id')->nullable()->constrained('rooms')->nullOnDelete();
            $table->enum('day_of_week', ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday']);
            $table->integer('period_no');
            $table->time('start_time');
            $table->time('end_time');
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->string('notes')->nullable();
            $table->timestamps();
            // helper columns, filled by triggers (only "active" rows are protected from clashes)
            $table->unsignedBigInteger('term_key')->default(0);
            $table->unsignedBigInteger('active_staff_key')->nullable();
            $table->unsignedBigInteger('active_class_key')->nullable();
            $table->unsignedBigInteger('active_room_key')->nullable();
            $table->unique(['active_staff_key', 'day_of_week', 'period_no', 'academic_year_id', 'term_key'], 'uq_tt_staff');
            $table->unique(['active_class_key', 'day_of_week', 'period_no', 'academic_year_id', 'term_key'], 'uq_tt_class');
            $table->unique(['active_room_key', 'day_of_week', 'period_no', 'academic_year_id', 'term_key'], 'uq_tt_room');
            $table->foreign('academic_year_id')->references('id')->on('academic_years')->restrictOnDelete();
            $table->foreign(['class_id', 'academic_year_id'])->references(['id', 'academic_year_id'])->on('classes')->cascadeOnDelete();
        });
        SqlSchema::checks('timetable', [
            'chk_tt_period' => 'period_no > 0',
            'chk_tt_time' => 'end_time > start_time',
        ]);
    }

    public function down(): void
    {
        foreach (['timetable', 'exam_invigilators', 'exam_schedules', 'exam_settings', 'exams', 'grading_scales', 'rooms', 'activity_results', 'lesson_activities', 'staff_syllabus', 'syllabus'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
