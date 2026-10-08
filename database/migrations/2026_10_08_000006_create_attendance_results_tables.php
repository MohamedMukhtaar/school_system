<?php

use App\Support\SqlSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/* schema.sql §13–§15 — attendance, staff schedules / leave, results, report cards, certificates, transfers. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_attendance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->unsignedBigInteger('class_id');
            $table->foreignId('subject_id')->nullable()->constrained('subjects')->nullOnDelete();
            $table->foreignId('staff_id')->nullable()->constrained('staff')->nullOnDelete();
            $table->unsignedBigInteger('academic_year_id');
            $table->foreignId('term_id')->nullable()->constrained('terms')->nullOnDelete();
            $table->date('attendance_date')->index('idx_satt_date');
            $table->integer('period_no')->default(0);   // 0 = daily
            $table->enum('status', ['present', 'absent', 'late', 'excused'])->index('idx_satt_status');
            $table->string('remarks')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['student_id', 'attendance_date', 'period_no']);
            $table->index(['class_id', 'attendance_date'], 'idx_satt_class_date');
            $table->foreign('academic_year_id')->references('id')->on('academic_years')->restrictOnDelete();
            $table->foreign(['class_id', 'academic_year_id'])->references(['id', 'academic_year_id'])->on('classes')->restrictOnDelete();
        });
        SqlSchema::check('student_attendance', 'chk_satt_period', 'period_no >= 0');

        Schema::create('staff_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->enum('day_of_week', ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday']);
            $table->time('check_in_time');
            $table->time('check_out_time');
            $table->time('break_start')->nullable();
            $table->time('break_end')->nullable();
            $table->date('effective_from');
            $table->date('effective_to')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['staff_id', 'day_of_week', 'effective_from']);
        });
        SqlSchema::checks('staff_schedules', [
            'chk_ss_time' => 'check_out_time > check_in_time',
            'chk_ss_break' => 'break_start IS NULL OR break_end IS NULL OR break_end > break_start',
            'chk_ss_effective' => 'effective_to IS NULL OR effective_to >= effective_from',
        ]);

        Schema::create('staff_attendance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->date('attendance_date');
            $table->time('check_in')->nullable();
            $table->time('check_out')->nullable();
            $table->enum('status', ['present', 'absent', 'late', 'half_day', 'leave']);
            $table->integer('late_minutes')->default(0);
            $table->string('remarks')->nullable();
            $table->timestamps();
            $table->unique(['staff_id', 'attendance_date']);
            $table->index(['branch_id', 'attendance_date'], 'idx_sat_branch_date');
        });
        SqlSchema::checks('staff_attendance', [
            'chk_sat_late' => 'late_minutes >= 0',
            'chk_sat_time' => 'check_in IS NULL OR check_out IS NULL OR check_out >= check_in',
        ]);

        Schema::create('staff_leaves', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->enum('leave_type', ['sick', 'annual', 'maternity', 'unpaid', 'other']);
            $table->date('start_date');
            $table->date('end_date');
            $table->text('reason')->nullable();
            $table->enum('status', ['pending', 'approved', 'rejected', 'cancelled'])->default('pending')->index('idx_sl_status');
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
        });
        SqlSchema::check('staff_leaves', 'chk_sl_dates', 'end_date >= start_date');

        // ---- §14 results / report cards / certificates
        Schema::create('results', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('exam_id');
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->unsignedBigInteger('class_id');
            $table->foreignId('subject_id')->constrained('subjects')->restrictOnDelete();
            $table->unsignedBigInteger('academic_year_id');
            $table->foreignId('term_id')->nullable()->constrained('terms')->nullOnDelete();
            $table->decimal('marks_obtained', 6, 2)->default(0);
            $table->decimal('max_marks', 6, 2)->default(100);
            $table->decimal('percentage', 5, 2)->storedAs('CASE WHEN max_marks > 0 THEN ROUND(marks_obtained * 100 / max_marks, 2) ELSE 0 END');
            $table->string('grade', 10)->nullable();
            $table->decimal('points', 4, 2)->default(0);
            $table->boolean('is_pass')->default(true);
            $table->string('remarks')->nullable();
            $table->foreignId('entered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['exam_id', 'student_id', 'subject_id']);
            $table->foreign('academic_year_id')->references('id')->on('academic_years')->restrictOnDelete();
            $table->foreign(['exam_id', 'academic_year_id'])->references(['id', 'academic_year_id'])->on('exams')->restrictOnDelete();
            $table->foreign(['class_id', 'academic_year_id'])->references(['id', 'academic_year_id'])->on('classes')->restrictOnDelete();
        });
        SqlSchema::check('results', 'chk_results_marks', 'max_marks > 0 AND marks_obtained >= 0 AND marks_obtained <= max_marks');

        Schema::create('report_cards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->unsignedBigInteger('class_id');
            $table->unsignedBigInteger('academic_year_id');
            $table->foreignId('term_id')->nullable()->constrained('terms')->restrictOnDelete();
            $table->decimal('total_marks', 8, 2)->default(0);
            $table->decimal('total_max', 8, 2)->default(0);
            $table->decimal('average_percent', 5, 2)->default(0);
            $table->decimal('total_points', 6, 2)->default(0);
            $table->decimal('gpa', 4, 2)->default(0);
            $table->string('overall_grade', 10)->nullable();
            $table->integer('rank_in_class')->nullable();
            $table->integer('total_students')->nullable();
            $table->text('teacher_remarks')->nullable();
            $table->text('principal_remarks')->nullable();
            $table->enum('status', ['draft', 'published'])->default('draft');
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('term_key')->storedAs('IFNULL(term_id, 0)');   // whole-year card = term 0
            $table->unique(['student_id', 'academic_year_id', 'term_key'], 'uq_report_card');
            $table->foreign('academic_year_id')->references('id')->on('academic_years')->restrictOnDelete();
            $table->foreign(['class_id', 'academic_year_id'])->references(['id', 'academic_year_id'])->on('classes')->restrictOnDelete();
        });
        SqlSchema::checks('report_cards', [
            'chk_rc_avg' => 'average_percent BETWEEN 0 AND 100',
            'chk_rc_rank' => 'rank_in_class IS NULL OR rank_in_class > 0',
            'chk_rc_total' => 'total_marks <= total_max',
        ]);

        Schema::create('certificates', function (Blueprint $table) {
            $table->id();
            $table->string('certificate_no', 80)->unique();
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->enum('type', ['graduation', 'transcript', 'completion', 'transfer', 'character'])->index('idx_cert_type');
            $table->string('title', 200);
            $table->foreignId('academic_year_id')->nullable()->constrained('academic_years')->restrictOnDelete();
            $table->foreignId('class_id')->nullable()->constrained('classes')->restrictOnDelete();
            $table->date('issue_date');
            $table->decimal('gpa', 4, 2)->nullable();
            $table->string('division', 50)->nullable();
            $table->text('remarks')->nullable();
            $table->string('file_path')->nullable();
            $table->foreignId('issued_by')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('status', ['issued', 'revoked', 'draft'])->default('issued');
            $table->timestamps();
        });

        // ---- §15 student transfers (academic year / class / branch)
        Schema::create('transfers', function (Blueprint $table) {
            $table->id();
            $table->enum('transfer_type', ['academic', 'class', 'branch'])->index('idx_tr_type');
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->foreignId('from_branch_id')->nullable()->constrained('branches')->restrictOnDelete();
            $table->foreignId('to_branch_id')->nullable()->constrained('branches')->restrictOnDelete();
            $table->foreignId('from_class_id')->nullable()->constrained('classes')->restrictOnDelete();
            $table->foreignId('to_class_id')->nullable()->constrained('classes')->restrictOnDelete();
            $table->foreignId('from_academic_year_id')->nullable()->constrained('academic_years')->restrictOnDelete();
            $table->foreignId('to_academic_year_id')->nullable()->constrained('academic_years')->restrictOnDelete();
            $table->date('transfer_date');
            $table->text('reason')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending')->index('idx_tr_status');
            $table->timestamps();
        });
        SqlSchema::check('transfers', 'chk_transfers_kind', "
            (transfer_type = 'branch'   AND from_branch_id IS NOT NULL AND to_branch_id IS NOT NULL AND from_branch_id <> to_branch_id) OR
            (transfer_type = 'class'    AND from_class_id  IS NOT NULL AND to_class_id  IS NOT NULL AND from_class_id  <> to_class_id) OR
            (transfer_type = 'academic' AND from_academic_year_id IS NOT NULL AND to_academic_year_id IS NOT NULL AND from_academic_year_id <> to_academic_year_id)");
    }

    public function down(): void
    {
        foreach (['transfers', 'certificates', 'report_cards', 'results', 'staff_leaves', 'staff_attendance', 'staff_schedules', 'student_attendance'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
