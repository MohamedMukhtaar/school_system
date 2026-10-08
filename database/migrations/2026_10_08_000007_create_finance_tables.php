<?php

use App\Support\SqlSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/* schema.sql §16 — finance. Rule from the SQL file: money records are never deleted (RESTRICT);
   a mistake is corrected with status = 'cancelled'.

   Additions so the existing screens fit (marked "app:"):
   - fee_structures.level_id  — the Pricing Engine fee structure is per level (class_id NULL = whole level)
   - fee_structures.is_required / status
   - charges.tax, period, fee_structure_id, discount_note — Student Charges keeps the discount and tax
     fixed at the moment of charging and blocks a duplicate charge for the same fee and period
   - receipts.status — a wrong receipt is cancelled, not deleted
   - expenses.status / approved_by — expense approval
   - discount_schemes, student_discounts, tax_rules — Pricing Engine (Discounts & Scholarships, Tax) */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('account_name', 150);
            $table->enum('account_type', ['cash', 'bank', 'mobile'])->default('cash');
            $table->string('account_no', 100)->nullable();
            $table->decimal('opening_balance', 12, 2)->default(0);
            $table->decimal('current_balance', 12, 2)->default(0);   // kept by triggers
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['branch_id', 'account_name']);
        });

        Schema::create('account_transfers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('from_account_id')->constrained('accounts')->restrictOnDelete();
            $table->foreignId('to_account_id')->constrained('accounts')->restrictOnDelete();
            $table->decimal('amount', 12, 2);
            $table->date('transfer_date');
            $table->string('reference_no', 100)->nullable();
            $table->string('remarks')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        SqlSchema::checks('account_transfers', [
            'chk_at_amount' => 'amount > 0',
            'chk_at_accounts' => 'from_account_id <> to_account_id',
        ]);

        Schema::create('fee_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 150);
            $table->enum('applies_to', ['class', 'exam', 'graduation', 'single', 'monthly', 'other'])->default('class');
            $table->string('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['branch_id', 'name']);
        });

        Schema::create('fee_structures', function (Blueprint $table) {
            $table->id();
            $table->foreignId('fee_type_id')->constrained('fee_types')->restrictOnDelete();
            $table->foreignId('level_id')->nullable()->constrained('levels')->restrictOnDelete();   // app
            $table->foreignId('class_id')->nullable()->constrained('classes')->restrictOnDelete();
            $table->foreignId('exam_id')->nullable()->constrained('exams')->restrictOnDelete();
            $table->foreignId('academic_year_id')->constrained('academic_years')->restrictOnDelete();
            $table->decimal('amount', 12, 2)->default(0);
            $table->date('due_date')->nullable();
            $table->boolean('is_required')->default(true);                         // app
            $table->enum('status', ['active', 'inactive'])->default('active');     // app
            $table->timestamps();
            // NULL = "all": helper columns so the unique key treats NULL as one value
            $table->unsignedBigInteger('level_key')->storedAs('IFNULL(level_id, 0)');
            $table->unsignedBigInteger('class_key')->storedAs('IFNULL(class_id, 0)');
            $table->unsignedBigInteger('exam_key')->storedAs('IFNULL(exam_id, 0)');
            $table->unique(['fee_type_id', 'level_key', 'class_key', 'exam_key', 'academic_year_id'], 'uq_fee_structure');
        });
        SqlSchema::check('fee_structures', 'chk_fs_amount', 'amount >= 0');

        Schema::create('charges', function (Blueprint $table) {
            $table->id();
            $table->string('charge_no', 50)->unique();   // INV-2026-0001
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('fee_type_id')->nullable()->constrained('fee_types')->restrictOnDelete();
            $table->foreignId('fee_structure_id')->nullable()->constrained('fee_structures')->restrictOnDelete();   // app
            $table->foreignId('academic_year_id')->constrained('academic_years')->restrictOnDelete();
            $table->foreignId('term_id')->nullable()->constrained('terms')->restrictOnDelete();
            $table->string('period', 20)->nullable();   // app: "2026-09", a term name or the year
            $table->decimal('amount', 12, 2)->default(0);
            $table->decimal('discount', 12, 2)->default(0);
            $table->string('discount_note')->nullable();   // app
            $table->decimal('tax', 12, 2)->default(0);     // app
            $table->decimal('fine', 12, 2)->default(0);
            $table->decimal('total_amount', 12, 2)->storedAs('amount - discount + tax + fine');
            $table->decimal('paid_amount', 12, 2)->default(0);   // kept by triggers (receipts)
            $table->decimal('balance', 12, 2)->storedAs('amount - discount + tax + fine - paid_amount');
            $table->date('issue_date');
            $table->date('due_date')->nullable();
            $table->enum('status', ['unpaid', 'partial', 'paid', 'overdue', 'cancelled'])->default('unpaid');   // trigger
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['id', 'student_id', 'branch_id']);
            $table->index(['student_id', 'status'], 'idx_ch_student_status');
            $table->index('status', 'idx_ch_status');
            $table->index('due_date', 'idx_ch_due');
            $table->index(['student_id', 'fee_type_id', 'period'], 'idx_ch_student_fee_period');
        });
        SqlSchema::checks('charges', [
            'chk_ch_amounts' => 'amount >= 0 AND discount >= 0 AND tax >= 0 AND fine >= 0',
            'chk_ch_discount' => 'discount <= amount + fine',
            'chk_ch_paid' => 'paid_amount >= 0 AND paid_amount <= amount - discount + tax + fine',
            'chk_ch_due' => 'due_date IS NULL OR due_date >= issue_date',
        ]);

        Schema::create('charge_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('charge_id')->constrained('charges')->cascadeOnDelete();
            $table->string('description')->nullable();
            $table->decimal('amount', 12, 2)->default(0);
            $table->timestamps();
        });
        SqlSchema::check('charge_items', 'chk_ci_amount', 'amount >= 0');

        Schema::create('receipts', function (Blueprint $table) {
            $table->id();
            $table->string('receipt_no', 50)->unique();   // RCPT-0001
            $table->unsignedBigInteger('charge_id');
            $table->unsignedBigInteger('student_id');
            $table->unsignedBigInteger('branch_id');
            $table->foreignId('account_id')->constrained('accounts')->restrictOnDelete();
            $table->decimal('amount_paid', 12, 2);
            $table->date('payment_date')->index('idx_rcp_date');
            $table->enum('method', ['cash', 'bank', 'card', 'mobile', 'cheque'])->default('cash');
            $table->string('transaction_id', 100)->nullable();
            $table->string('remarks')->nullable();
            $table->enum('status', ['active', 'cancelled'])->default('active');   // app
            $table->foreignId('received_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->foreign('student_id')->references('id')->on('students')->restrictOnDelete();
            $table->foreign('branch_id')->references('id')->on('branches')->restrictOnDelete();
            // the receipt must belong to the same student and branch as its charge
            $table->foreign(['charge_id', 'student_id', 'branch_id'])->references(['id', 'student_id', 'branch_id'])->on('charges')->restrictOnDelete();
        });
        SqlSchema::check('receipts', 'chk_rcp_amount', 'amount_paid > 0');

        Schema::create('other_income', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('account_id')->nullable()->constrained('accounts')->restrictOnDelete();
            $table->string('source', 150);
            $table->decimal('amount', 12, 2);
            $table->date('income_date');
            $table->string('reference_no', 100)->nullable();
            $table->text('description')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        SqlSchema::check('other_income', 'chk_oi_amount', 'amount > 0');

        Schema::create('expense_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 150);
            $table->timestamps();
            $table->unique(['branch_id', 'name']);
        });

        Schema::create('expenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('account_id')->nullable()->constrained('accounts')->restrictOnDelete();
            $table->foreignId('expense_category_id')->nullable()->constrained('expense_categories')->restrictOnDelete();
            $table->string('expense_no', 50)->nullable()->unique();   // app: EXP-2026-0001
            $table->string('title');
            $table->decimal('amount', 12, 2);
            $table->date('expense_date')->index('idx_exp_date');
            $table->enum('payment_method', ['cash', 'bank', 'card', 'mobile', 'cheque'])->default('cash');
            $table->string('reference_no', 100)->nullable();
            $table->text('description')->nullable();
            $table->enum('status', ['pending', 'approved', 'rejected', 'cancelled'])->default('approved');   // app
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();              // app
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        SqlSchema::check('expenses', 'chk_exp_amount', 'amount > 0');

        Schema::create('payroll', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->string('payroll_no', 50)->nullable()->unique();   // app: PAY-2026-09-001
            $table->smallInteger('month');
            $table->smallInteger('year');
            $table->decimal('basic_salary', 12, 2)->default(0);
            $table->decimal('allowances', 12, 2)->default(0);   // kept by triggers (payroll_items)
            $table->decimal('deductions', 12, 2)->default(0);   // kept by triggers (payroll_items)
            $table->decimal('net_salary', 12, 2)->storedAs('basic_salary + allowances - deductions');
            $table->date('payment_date')->nullable();
            $table->foreignId('account_id')->nullable()->constrained('accounts')->restrictOnDelete();
            $table->enum('status', ['pending', 'paid', 'cancelled'])->default('pending')->index('idx_pr_status');
            $table->string('remarks')->nullable();
            $table->timestamps();
            $table->unique(['staff_id', 'month', 'year']);
            $table->index(['year', 'month'], 'idx_pr_year_month');
        });
        SqlSchema::checks('payroll', [
            'chk_pr_month' => 'month BETWEEN 1 AND 12',
            'chk_pr_year' => 'year BETWEEN 2000 AND 2100',
            'chk_pr_amounts' => 'basic_salary >= 0 AND allowances >= 0 AND deductions >= 0',
            'chk_pr_deductions' => 'deductions <= basic_salary + allowances',
            'chk_pr_paid' => "status <> 'paid' OR (account_id IS NOT NULL AND payment_date IS NOT NULL)",
        ]);

        Schema::create('payroll_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_id')->constrained('payroll')->cascadeOnDelete();
            $table->enum('item_type', ['allowance', 'deduction']);
            $table->string('name', 150);
            $table->decimal('amount', 12, 2)->default(0);
            $table->timestamps();
        });
        SqlSchema::check('payroll_items', 'chk_pi_amount', 'amount >= 0');

        // ---- app: Pricing Engine
        Schema::create('discount_schemes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('code', 50)->nullable();
            $table->string('name', 150);
            $table->enum('type', ['percentage_discount', 'fixed_discount', 'full_scholarship', 'partial_scholarship', 'sibling_discount', 'staff_child_discount']);
            $table->enum('mode', ['percentage', 'fixed'])->default('percentage');
            $table->decimal('value', 12, 2)->default(0);
            $table->json('applies_to')->nullable();   // fee_type ids; empty = every fee
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['branch_id', 'name']);
        });
        SqlSchema::checks('discount_schemes', [
            'chk_ds_value' => 'value >= 0',
            'chk_ds_percent' => "mode <> 'percentage' OR value <= 100",
        ]);

        Schema::create('student_discounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->foreignId('discount_scheme_id')->constrained('discount_schemes')->restrictOnDelete();
            $table->enum('mode', ['percentage', 'fixed']);       // copied from the scheme when assigned
            $table->decimal('value', 12, 2);
            $table->json('applies_to')->nullable();
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->foreignId('linked_staff_id')->nullable()->constrained('staff')->nullOnDelete();   // staff child discount
            $table->string('note')->nullable();
            $table->enum('status', ['active', 'ended'])->default('active');
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('ended_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
            $table->index(['student_id', 'status']);
        });
        SqlSchema::check('student_discounts', 'chk_sd_dates', 'end_date IS NULL OR end_date >= start_date');

        Schema::create('tax_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 150);
            $table->decimal('rate', 5, 2);
            $table->enum('mode', ['exclusive', 'inclusive'])->default('exclusive');
            $table->json('applies_to')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['branch_id', 'name']);
        });
        SqlSchema::check('tax_rules', 'chk_tax_rate', 'rate BETWEEN 0 AND 100');
    }

    public function down(): void
    {
        foreach (['tax_rules', 'student_discounts', 'discount_schemes', 'payroll_items', 'payroll', 'expenses', 'expense_categories', 'other_income', 'receipts', 'charge_items', 'charges', 'fee_structures', 'fee_types', 'account_transfers', 'accounts'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
