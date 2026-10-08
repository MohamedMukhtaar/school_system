<?php

use App\Support\SqlSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/* Phase 3 — the tables with foreign keys now used by the screens (students, teachers & staff, classes,
   enrollments, subject classes, timetable, attendance, leave, exams, results, fees, expenses, payroll).
   Adds the fields those screens already have, three small tables the screens need (departments,
   exam_registrations, expense_payments) and "updated_by" (the Who column). */
return new class extends Migration
{
    private array $editorTables = [
        'students', 'staff', 'classes', 'student_enrollments', 'teacher_classes', 'exams', 'exam_schedules', 'results',
        'student_attendance', 'staff_attendance', 'staff_leaves', 'payroll', 'fee_structures', 'charges', 'receipts', 'expenses',
        'timetable', 'student_discounts',
    ];

    public function up(): void
    {
        $mysql = SqlSchema::isMysql();

        // ---- people
        if ($mysql) {
            DB::statement("ALTER TABLE students MODIFY status ENUM('active','inactive','graduated','transferred','dropped') NOT NULL DEFAULT 'active'");
            DB::statement('ALTER TABLE students MODIFY photo MEDIUMTEXT NULL');   // small photos are kept as data URLs
            DB::statement('ALTER TABLE staff MODIFY photo MEDIUMTEXT NULL');
        }
        Schema::table('students', function (Blueprint $table) {
            $table->string('status_reason')->nullable()->after('status');
            $table->date('status_date')->nullable()->after('status_reason');
        });
        Schema::table('staff', function (Blueprint $table) {
            $table->string('department', 100)->nullable()->after('staff_type');
            $table->string('designation', 100)->nullable()->after('department');
            $table->string('main_subject', 150)->nullable()->after('designation');   // teachers
            $table->string('qualification', 150)->nullable()->after('main_subject');
            $table->unsignedTinyInteger('max_periods')->default(28)->after('qualification');
            $table->string('status_reason')->nullable()->after('status');
            $table->date('status_date')->nullable()->after('status_reason');
        });

        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 100);
            $table->enum('type', ['academic', 'administrative'])->default('academic');
            $table->foreignId('head_staff_id')->nullable()->constrained('staff')->nullOnDelete();
            $table->string('location', 100)->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['branch_id', 'name']);
        });

        // ---- classes
        Schema::table('classes', function (Blueprint $table) {
            $table->string('section', 10)->nullable()->after('name');
            $table->foreignId('room_id')->nullable()->after('section')->constrained('rooms')->nullOnDelete();
            $table->foreignId('shift_id')->nullable()->after('room_id')->constrained('shifts')->nullOnDelete();
        });
        if ($mysql) {
            DB::statement("ALTER TABLE student_enrollments MODIFY status ENUM('active','promoted','transferred','graduated','inactive') NOT NULL DEFAULT 'active'");
        }
        Schema::table('teacher_classes', function (Blueprint $table) {
            $table->unsignedTinyInteger('weekly_periods')->default(4);
            $table->enum('status', ['active', 'inactive'])->default('active');
        });

        // ---- timetable: a period can be unassigned or non-teaching (assembly, library, sports)
        Schema::table('timetable', function (Blueprint $table) {
            $table->unsignedBigInteger('staff_id')->nullable()->change();
            $table->unsignedBigInteger('subject_id')->nullable()->change();
            $table->enum('kind', ['lesson', 'non_teaching'])->default('lesson')->after('room_id');
            $table->string('activity', 100)->nullable()->after('kind');
        });

        // ---- exams
        if ($mysql) {
            DB::statement("ALTER TABLE exams MODIFY status ENUM('draft','published','scheduled','ongoing','completed','cancelled') NOT NULL DEFAULT 'draft'");
        }
        Schema::create('exam_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exam_id')->constrained('exams')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->foreignId('class_id')->nullable()->constrained('classes')->nullOnDelete();
            $table->date('registered_on')->nullable();
            $table->enum('status', ['approved', 'pending', 'rejected'])->default('approved');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['exam_id', 'student_id']);
        });

        // ---- leave: staff or students
        Schema::table('staff_leaves', function (Blueprint $table) {
            $table->unsignedBigInteger('staff_id')->nullable()->change();
            $table->foreignId('student_id')->nullable()->after('staff_id')->constrained('students')->cascadeOnDelete();
        });
        if ($mysql) {
            DB::statement("ALTER TABLE staff_leaves MODIFY leave_type ENUM('sick','annual','maternity','family','unpaid','other') NOT NULL");
        }
        SqlSchema::check('staff_leaves', 'chk_sl_applicant', '(staff_id IS NULL) <> (student_id IS NULL)');

        // ---- money
        Schema::table('fee_structures', fn (Blueprint $table) => $table->string('frequency', 20)->default('Monthly')->after('amount'));
        Schema::table('charges', fn (Blueprint $table) => $table->string('cancel_reason')->nullable()->after('notes'));
        Schema::table('receipts', fn (Blueprint $table) => $table->string('cancel_reason')->nullable()->after('status'));
        Schema::table('payroll', fn (Blueprint $table) => $table->string('payment_method', 30)->nullable()->after('account_id'));

        // an approved expense is owed; the money leaves an account when the expense is paid
        Schema::create('expense_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('payment_no', 50)->unique();   // EPY-0001
            $table->foreignId('expense_id')->constrained('expenses')->restrictOnDelete();
            $table->string('payee', 150);
            $table->decimal('amount', 12, 2);
            $table->date('payment_date');
            $table->string('method', 30)->nullable();
            $table->foreignId('account_id')->nullable()->constrained('accounts')->restrictOnDelete();
            $table->string('reference_no', 100)->nullable();
            $table->enum('status', ['paid', 'pending', 'cancelled'])->default('paid');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index('payment_date');
        });
        SqlSchema::check('expense_payments', 'chk_epy_amount', 'amount > 0');

        foreach ($this->editorTables as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete());
        }

        if ($mysql) {
            // balances: expenses count through their payments (an expense with its own account still counts as before)
            DB::unprepared('DROP PROCEDURE IF EXISTS recalc_account');
            DB::unprepared("CREATE PROCEDURE recalc_account(IN p_account_id BIGINT UNSIGNED)
             BEGIN
                IF p_account_id IS NOT NULL THEN
                    UPDATE accounts a
                    SET a.current_balance = a.opening_balance
                        + COALESCE((SELECT SUM(amount_paid) FROM receipts          WHERE account_id      = p_account_id AND status = 'active'), 0)
                        + COALESCE((SELECT SUM(amount)      FROM other_income      WHERE account_id      = p_account_id AND status = 'active'), 0)
                        + COALESCE((SELECT SUM(amount)      FROM account_transfers WHERE to_account_id   = p_account_id AND status = 'active'), 0)
                        - COALESCE((SELECT SUM(amount)      FROM account_transfers WHERE from_account_id = p_account_id AND status = 'active'), 0)
                        - COALESCE((SELECT SUM(amount)      FROM expenses          WHERE account_id      = p_account_id AND status = 'approved'), 0)
                        - COALESCE((SELECT SUM(amount)      FROM expense_payments  WHERE account_id      = p_account_id AND status = 'paid'), 0)
                        - COALESCE((SELECT SUM(net_salary)  FROM payroll           WHERE account_id      = p_account_id AND status = 'paid'), 0)
                    WHERE a.id = p_account_id;
                END IF;
             END");
            DB::unprepared('CREATE TRIGGER trg_expense_payments_ai AFTER INSERT ON expense_payments FOR EACH ROW BEGIN CALL recalc_account(NEW.account_id); END');
            DB::unprepared('CREATE TRIGGER trg_expense_payments_au AFTER UPDATE ON expense_payments FOR EACH ROW
                BEGIN CALL recalc_account(NEW.account_id); IF NOT (OLD.account_id <=> NEW.account_id) THEN CALL recalc_account(OLD.account_id); END IF; END');
            DB::unprepared('CREATE TRIGGER trg_expense_payments_ad AFTER DELETE ON expense_payments FOR EACH ROW BEGIN CALL recalc_account(OLD.account_id); END');
        }
    }

    public function down(): void
    {
        if (SqlSchema::isMysql()) {
            foreach (['ai', 'au', 'ad'] as $t) {
                DB::unprepared("DROP TRIGGER IF EXISTS trg_expense_payments_{$t}");
            }
        }
        foreach ($this->editorTables as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->dropConstrainedForeignId('updated_by'));
        }
        Schema::dropIfExists('expense_payments');
        Schema::table('payroll', fn (Blueprint $table) => $table->dropColumn('payment_method'));
        Schema::table('receipts', fn (Blueprint $table) => $table->dropColumn('cancel_reason'));
        Schema::table('charges', fn (Blueprint $table) => $table->dropColumn('cancel_reason'));
        Schema::table('fee_structures', fn (Blueprint $table) => $table->dropColumn('frequency'));
        if (SqlSchema::isMysql()) {
            DB::statement('ALTER TABLE staff_leaves DROP CONSTRAINT chk_sl_applicant');
        }
        Schema::table('staff_leaves', fn (Blueprint $table) => $table->dropConstrainedForeignId('student_id'));
        Schema::dropIfExists('exam_registrations');
        Schema::table('timetable', fn (Blueprint $table) => $table->dropColumn(['kind', 'activity']));
        Schema::table('teacher_classes', fn (Blueprint $table) => $table->dropColumn(['weekly_periods', 'status']));
        Schema::table('classes', function (Blueprint $table) {
            $table->dropConstrainedForeignId('shift_id');
            $table->dropConstrainedForeignId('room_id');
            $table->dropColumn('section');
        });
        Schema::dropIfExists('departments');
        Schema::table('staff', fn (Blueprint $table) => $table->dropColumn(['department', 'designation', 'main_subject', 'qualification', 'max_periods', 'status_reason', 'status_date']));
        Schema::table('students', fn (Blueprint $table) => $table->dropColumn(['status_reason', 'status_date']));
    }
};
