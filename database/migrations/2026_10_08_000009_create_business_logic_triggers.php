<?php

use App\Support\SqlSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/* schema.sql PART 4 — business logic (stored procedures + triggers), MySQL / MariaDB only.
   Same rules as the SQL file, adjusted for the app columns:
   - charge totals include tax
   - cancelled receipts and non-approved expenses do not move money */
return new class extends Migration
{
    private array $procedures = ['mark_overdue_charges', 'recalc_charge', 'recalc_account', 'recalc_payroll', 'recalc_class_count', 'check_exam_clash'];

    private array $triggers = [
        'trg_charges_status_ins', 'trg_charges_status_upd',
        'trg_accounts_ins', 'trg_accounts_opening_upd',
        'trg_receipts_bi', 'trg_receipts_bu', 'trg_receipts_ai', 'trg_receipts_au', 'trg_receipts_ad',
        'trg_other_income_ai', 'trg_other_income_au', 'trg_other_income_ad',
        'trg_expenses_ai', 'trg_expenses_au', 'trg_expenses_ad',
        'trg_payroll_ai', 'trg_payroll_au', 'trg_payroll_ad',
        'trg_account_transfers_ai', 'trg_account_transfers_au', 'trg_account_transfers_ad',
        'trg_payroll_items_ai', 'trg_payroll_items_au', 'trg_payroll_items_ad',
        'trg_enrollments_ai', 'trg_enrollments_au', 'trg_enrollments_ad',
        'trg_activity_results_bi', 'trg_activity_results_bu',
        'trg_exam_schedules_bi', 'trg_exam_schedules_bu',
        'trg_syllabus_keys_bi', 'trg_syllabus_keys_bu',
        'trg_timetable_keys_bi', 'trg_timetable_keys_bu',
        'trg_branch_settings_keys_bi', 'trg_branch_settings_keys_bu',
        'trg_terms_bd', 'trg_rooms_bd',
    ];

    public function up(): void
    {
        if (! SqlSchema::isMysql()) {
            return;
        }
        // procedures are not removed by migrate:fresh (only tables are), so start clean
        $this->down();

        $statusLogic = "
            DECLARE v_total DECIMAL(12,2);
            SET v_total = NEW.amount - NEW.discount + NEW.tax + NEW.fine;
            IF NEW.status = 'cancelled' THEN
                IF NEW.paid_amount > 0 THEN
                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'This charge has payments — cancel its receipts first';
                END IF;
            ELSEIF NEW.paid_amount >= v_total THEN SET NEW.status = 'paid';
            ELSEIF NEW.paid_amount > 0 THEN SET NEW.status = 'partial';
            ELSEIF NEW.due_date IS NOT NULL AND NEW.due_date < CURRENT_DATE THEN SET NEW.status = 'overdue';
            ELSE SET NEW.status = 'unpaid';
            END IF;";

        $sql = [
            // 4.1 charges.status
            "CREATE TRIGGER trg_charges_status_ins BEFORE INSERT ON charges FOR EACH ROW BEGIN {$statusLogic} END",
            "CREATE TRIGGER trg_charges_status_upd BEFORE UPDATE ON charges FOR EACH ROW BEGIN {$statusLogic} END",
            "CREATE PROCEDURE mark_overdue_charges()
             BEGIN
                UPDATE charges SET status = status WHERE status = 'unpaid' AND due_date < CURRENT_DATE;
                SELECT ROW_COUNT() AS updated_rows;
             END",

            // 4.2 charges.paid_amount <- receipts
            "CREATE PROCEDURE recalc_charge(IN p_charge_id BIGINT UNSIGNED)
             BEGIN
                UPDATE charges
                SET paid_amount = COALESCE((SELECT SUM(amount_paid) FROM receipts WHERE charge_id = p_charge_id AND status = 'active'), 0)
                WHERE id = p_charge_id;
             END",

            // 4.3 accounts.current_balance
            "CREATE PROCEDURE recalc_account(IN p_account_id BIGINT UNSIGNED)
             BEGIN
                IF p_account_id IS NOT NULL THEN
                    UPDATE accounts a
                    SET a.current_balance = a.opening_balance
                        + COALESCE((SELECT SUM(amount_paid) FROM receipts          WHERE account_id      = p_account_id AND status = 'active'), 0)
                        + COALESCE((SELECT SUM(amount)      FROM other_income      WHERE account_id      = p_account_id), 0)
                        + COALESCE((SELECT SUM(amount)      FROM account_transfers WHERE to_account_id   = p_account_id), 0)
                        - COALESCE((SELECT SUM(amount)      FROM account_transfers WHERE from_account_id = p_account_id), 0)
                        - COALESCE((SELECT SUM(amount)      FROM expenses          WHERE account_id      = p_account_id AND status = 'approved'), 0)
                        - COALESCE((SELECT SUM(net_salary)  FROM payroll           WHERE account_id      = p_account_id AND status = 'paid'), 0)
                    WHERE a.id = p_account_id;
                END IF;
             END",
            "CREATE TRIGGER trg_accounts_ins BEFORE INSERT ON accounts FOR EACH ROW
             BEGIN SET NEW.current_balance = NEW.opening_balance; END",
            "CREATE TRIGGER trg_accounts_opening_upd BEFORE UPDATE ON accounts FOR EACH ROW
             BEGIN
                IF NOT (OLD.opening_balance <=> NEW.opening_balance) THEN
                    SET NEW.current_balance = OLD.current_balance - OLD.opening_balance + NEW.opening_balance;
                END IF;
             END",

            // 4.4 receipts -> charges + accounts
            "CREATE TRIGGER trg_receipts_bi BEFORE INSERT ON receipts FOR EACH ROW
             BEGIN
                IF EXISTS (SELECT 1 FROM charges WHERE id = NEW.charge_id AND status = 'cancelled') THEN
                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'This charge is cancelled — a receipt cannot be added';
                END IF;
             END",
            "CREATE TRIGGER trg_receipts_bu BEFORE UPDATE ON receipts FOR EACH ROW
             BEGIN
                IF NEW.status = 'active' AND EXISTS (SELECT 1 FROM charges WHERE id = NEW.charge_id AND status = 'cancelled') THEN
                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'This charge is cancelled — a receipt cannot be added';
                END IF;
             END",
            "CREATE TRIGGER trg_receipts_ai AFTER INSERT ON receipts FOR EACH ROW
             BEGIN CALL recalc_charge(NEW.charge_id); CALL recalc_account(NEW.account_id); END",
            "CREATE TRIGGER trg_receipts_au AFTER UPDATE ON receipts FOR EACH ROW
             BEGIN
                CALL recalc_charge(NEW.charge_id);
                CALL recalc_account(NEW.account_id);
                IF OLD.charge_id <> NEW.charge_id THEN CALL recalc_charge(OLD.charge_id); END IF;
                IF OLD.account_id <> NEW.account_id THEN CALL recalc_account(OLD.account_id); END IF;
             END",
            "CREATE TRIGGER trg_receipts_ad AFTER DELETE ON receipts FOR EACH ROW
             BEGIN CALL recalc_charge(OLD.charge_id); CALL recalc_account(OLD.account_id); END",
        ];

        // 4.5 / 4.6 other_income, expenses, payroll, account_transfers -> accounts
        foreach (['other_income', 'expenses', 'payroll'] as $table) {
            $sql[] = "CREATE TRIGGER trg_{$table}_ai AFTER INSERT ON {$table} FOR EACH ROW BEGIN CALL recalc_account(NEW.account_id); END";
            $sql[] = "CREATE TRIGGER trg_{$table}_au AFTER UPDATE ON {$table} FOR EACH ROW
                      BEGIN
                        CALL recalc_account(NEW.account_id);
                        IF NOT (OLD.account_id <=> NEW.account_id) THEN CALL recalc_account(OLD.account_id); END IF;
                      END";
            $sql[] = "CREATE TRIGGER trg_{$table}_ad AFTER DELETE ON {$table} FOR EACH ROW BEGIN CALL recalc_account(OLD.account_id); END";
        }
        $sql[] = "CREATE TRIGGER trg_account_transfers_ai AFTER INSERT ON account_transfers FOR EACH ROW
                  BEGIN CALL recalc_account(NEW.from_account_id); CALL recalc_account(NEW.to_account_id); END";
        $sql[] = "CREATE TRIGGER trg_account_transfers_au AFTER UPDATE ON account_transfers FOR EACH ROW
                  BEGIN
                    CALL recalc_account(NEW.from_account_id); CALL recalc_account(NEW.to_account_id);
                    CALL recalc_account(OLD.from_account_id); CALL recalc_account(OLD.to_account_id);
                  END";
        $sql[] = "CREATE TRIGGER trg_account_transfers_ad AFTER DELETE ON account_transfers FOR EACH ROW
                  BEGIN CALL recalc_account(OLD.from_account_id); CALL recalc_account(OLD.to_account_id); END";

        // 4.7 payroll_items -> payroll.allowances / deductions
        $sql[] = "CREATE PROCEDURE recalc_payroll(IN p_payroll_id BIGINT UNSIGNED)
                  BEGIN
                    UPDATE payroll
                    SET allowances = COALESCE((SELECT SUM(amount) FROM payroll_items WHERE payroll_id = p_payroll_id AND item_type = 'allowance'), 0),
                        deductions = COALESCE((SELECT SUM(amount) FROM payroll_items WHERE payroll_id = p_payroll_id AND item_type = 'deduction'), 0)
                    WHERE id = p_payroll_id;
                  END";
        $sql[] = "CREATE TRIGGER trg_payroll_items_ai AFTER INSERT ON payroll_items FOR EACH ROW BEGIN CALL recalc_payroll(NEW.payroll_id); END";
        $sql[] = "CREATE TRIGGER trg_payroll_items_au AFTER UPDATE ON payroll_items FOR EACH ROW
                  BEGIN
                    CALL recalc_payroll(NEW.payroll_id);
                    IF OLD.payroll_id <> NEW.payroll_id THEN CALL recalc_payroll(OLD.payroll_id); END IF;
                  END";
        $sql[] = "CREATE TRIGGER trg_payroll_items_ad AFTER DELETE ON payroll_items FOR EACH ROW BEGIN CALL recalc_payroll(OLD.payroll_id); END";

        // 4.8 classes.current_count <- student_enrollments
        $sql[] = "CREATE PROCEDURE recalc_class_count(IN p_class_id BIGINT UNSIGNED)
                  BEGIN
                    UPDATE classes
                    SET current_count = (SELECT COUNT(*) FROM student_enrollments WHERE class_id = p_class_id AND status = 'active')
                    WHERE id = p_class_id;
                  END";
        $sql[] = "CREATE TRIGGER trg_enrollments_ai AFTER INSERT ON student_enrollments FOR EACH ROW BEGIN CALL recalc_class_count(NEW.class_id); END";
        $sql[] = "CREATE TRIGGER trg_enrollments_au AFTER UPDATE ON student_enrollments FOR EACH ROW
                  BEGIN
                    CALL recalc_class_count(NEW.class_id);
                    IF OLD.class_id <> NEW.class_id THEN CALL recalc_class_count(OLD.class_id); END IF;
                  END";
        $sql[] = "CREATE TRIGGER trg_enrollments_ad AFTER DELETE ON student_enrollments FOR EACH ROW BEGIN CALL recalc_class_count(OLD.class_id); END";

        // 4.9 activity_results: marks <= max_marks
        foreach (['bi' => 'INSERT', 'bu' => 'UPDATE'] as $suffix => $event) {
            $sql[] = "CREATE TRIGGER trg_activity_results_{$suffix} BEFORE {$event} ON activity_results FOR EACH ROW
                      BEGIN
                        DECLARE v_max DECIMAL(6,2);
                        DECLARE v_msg VARCHAR(255);
                        SELECT max_marks INTO v_max FROM lesson_activities WHERE id = NEW.activity_id;
                        IF NEW.marks > v_max THEN
                            SET v_msg = CONCAT('Marks (', NEW.marks, ') are more than the activity maximum (', v_max, ')');
                            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
                        END IF;
                      END";
        }

        // 4.10 exam_schedules: room / class clash
        $sql[] = "CREATE PROCEDURE check_exam_clash(
                    IN p_id BIGINT UNSIGNED, IN p_class_id BIGINT UNSIGNED, IN p_room_id BIGINT UNSIGNED, IN p_date DATE,
                    IN p_start TIME, IN p_end TIME, IN p_status VARCHAR(20))
                  BEGIN
                    IF p_status <> 'cancelled' THEN
                        IF p_room_id IS NOT NULL AND EXISTS (
                            SELECT 1 FROM exam_schedules
                            WHERE room_id = p_room_id AND exam_date = p_date AND status <> 'cancelled'
                              AND id <> IFNULL(p_id, 0) AND start_time < p_end AND end_time > p_start
                        ) THEN
                            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Room clash: another exam uses this room at this time';
                        END IF;
                        IF EXISTS (
                            SELECT 1 FROM exam_schedules
                            WHERE class_id = p_class_id AND exam_date = p_date AND status <> 'cancelled'
                              AND id <> IFNULL(p_id, 0) AND start_time < p_end AND end_time > p_start
                        ) THEN
                            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Class clash: this class already has an exam at this time';
                        END IF;
                    END IF;
                  END";
        $sql[] = "CREATE TRIGGER trg_exam_schedules_bi BEFORE INSERT ON exam_schedules FOR EACH ROW
                  BEGIN CALL check_exam_clash(NULL, NEW.class_id, NEW.room_id, NEW.exam_date, NEW.start_time, NEW.end_time, NEW.status); END";
        $sql[] = "CREATE TRIGGER trg_exam_schedules_bu BEFORE UPDATE ON exam_schedules FOR EACH ROW
                  BEGIN CALL check_exam_clash(NEW.id, NEW.class_id, NEW.room_id, NEW.exam_date, NEW.start_time, NEW.end_time, NEW.status); END";

        // 4.11 helper columns (MariaDB cannot base generated columns on SET NULL / CASCADE FKs)
        foreach (['bi' => 'INSERT', 'bu' => 'UPDATE'] as $suffix => $event) {
            $sql[] = "CREATE TRIGGER trg_syllabus_keys_{$suffix} BEFORE {$event} ON syllabus FOR EACH ROW
                      BEGIN SET NEW.term_key = IFNULL(NEW.term_id, 0); END";
            $sql[] = "CREATE TRIGGER trg_timetable_keys_{$suffix} BEFORE {$event} ON timetable FOR EACH ROW
                      BEGIN
                        SET NEW.term_key         = IFNULL(NEW.term_id, 0);
                        SET NEW.active_staff_key = IF(NEW.status = 'active', NEW.staff_id, NULL);
                        SET NEW.active_class_key = IF(NEW.status = 'active', NEW.class_id, NULL);
                        SET NEW.active_room_key  = IF(NEW.status = 'active', NEW.room_id,  NULL);
                      END";
            $sql[] = "CREATE TRIGGER trg_branch_settings_keys_{$suffix} BEFORE {$event} ON branch_settings FOR EACH ROW
                      BEGIN SET NEW.branch_key = IFNULL(NEW.branch_id, 0); END";
        }
        $sql[] = "CREATE TRIGGER trg_terms_bd BEFORE DELETE ON terms FOR EACH ROW
                  BEGIN
                    UPDATE syllabus  SET term_id = NULL WHERE term_id = OLD.id;
                    UPDATE timetable SET term_id = NULL WHERE term_id = OLD.id;
                  END";
        $sql[] = "CREATE TRIGGER trg_rooms_bd BEFORE DELETE ON rooms FOR EACH ROW
                  BEGIN UPDATE timetable SET room_id = NULL WHERE room_id = OLD.id; END";

        foreach ($sql as $statement) {
            DB::unprepared($statement);
        }
    }

    public function down(): void
    {
        if (! SqlSchema::isMysql()) {
            return;
        }
        foreach ($this->triggers as $trigger) {
            DB::unprepared("DROP TRIGGER IF EXISTS {$trigger}");
        }
        foreach ($this->procedures as $procedure) {
            DB::unprepared("DROP PROCEDURE IF EXISTS {$procedure}");
        }
    }
};
