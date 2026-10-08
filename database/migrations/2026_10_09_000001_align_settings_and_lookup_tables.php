<?php

use App\Support\SqlSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/* Settings + lookup tables (no foreign keys other than the branch) now used by the screens:
   adds the fields those screens already have, a "shifts" table, who-changed-it (updated_by),
   social links on the organization, and lets money transfers / other income be reversed
   (status) instead of deleted — balances ignore reversed rows. */
return new class extends Migration
{
    private array $editorTables = [
        'academic_years', 'levels', 'subjects', 'rooms', 'responsibles', 'addresses', 'expense_categories',
        'accounts', 'account_transfers', 'other_income', 'discount_schemes', 'tax_rules', 'grading_scales', 'branch_settings', 'branches',
    ];

    public function up(): void
    {
        Schema::table('academic_years', function (Blueprint $table) {
            $table->enum('status', ['active', 'upcoming', 'closed'])->default('upcoming')->after('is_current');
            $table->unsignedTinyInteger('terms_count')->default(3)->after('status');
        });
        DB::table('academic_years')->where('is_current', true)->update(['status' => 'active']);
        DB::table('academic_years')->where('is_current', false)->where('end_date', '<', now()->toDateString())->update(['status' => 'closed']);
        Schema::table('levels', function (Blueprint $table) {
            $table->string('stage', 30)->nullable()->after('name');
            $table->enum('status', ['active', 'inactive'])->default('active')->after('order_no');
        });
        Schema::table('subjects', function (Blueprint $table) {
            $table->enum('category', ['core', 'elective'])->default('core')->after('type');
            $table->unsignedTinyInteger('weekly_periods')->default(3)->after('category');
        });
        Schema::table('rooms', function (Blueprint $table) {
            $table->string('building', 100)->nullable()->after('type');
            $table->string('floor', 50)->nullable()->after('building');
        });
        if (SqlSchema::isMysql()) {
            DB::statement("ALTER TABLE rooms MODIFY type ENUM('classroom','lab','hall','library','office','outdoor') NOT NULL DEFAULT 'classroom'");
        }

        Schema::create('shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 100);
            $table->time('start_time');
            $table->time('end_time');
            $table->string('description')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['branch_id', 'name']);
        });
        SqlSchema::check('shifts', 'chk_shifts_time', 'end_time > start_time');

        // "Expense Charges" screen = expense categories with a group, default amount and description
        Schema::table('expense_categories', function (Blueprint $table) {
            $table->string('category', 50)->nullable()->after('name');
            $table->decimal('default_amount', 12, 2)->default(0)->after('category');
            $table->string('description')->nullable()->after('default_amount');
            $table->enum('status', ['active', 'inactive'])->default('active')->after('description');
        });

        Schema::table('accounts', function (Blueprint $table) {
            $table->string('institution', 150)->nullable()->after('account_name');   // e.g. Premier Bank, Hormuud
            $table->string('provider', 50)->nullable()->after('account_type');       // screen type: Bank, Mobile Wallet, Hormuud, Cash
        });
        Schema::table('account_transfers', function (Blueprint $table) {
            $table->enum('status', ['active', 'reversed'])->default('active')->after('remarks');
            $table->string('reversal_reason')->nullable()->after('status');
        });
        Schema::table('other_income', function (Blueprint $table) {
            $table->enum('status', ['active', 'cancelled'])->default('active')->after('description');
            $table->string('cancel_reason')->nullable()->after('status');
        });

        Schema::table('organizations', function (Blueprint $table) {
            $table->string('facebook_url')->nullable();
            $table->string('tiktok_url')->nullable();
            $table->string('instagram_url')->nullable();
        });

        foreach (array_merge($this->editorTables, ['shifts']) as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            });
        }

        // balances ignore reversed transfers and cancelled income
        if (SqlSchema::isMysql()) {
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
                        - COALESCE((SELECT SUM(net_salary)  FROM payroll           WHERE account_id      = p_account_id AND status = 'paid'), 0)
                    WHERE a.id = p_account_id;
                END IF;
             END");
        }
    }

    public function down(): void
    {
        foreach (array_merge($this->editorTables, ['shifts']) as $name) {
            if (Schema::hasTable($name)) {
                Schema::table($name, fn (Blueprint $table) => $table->dropConstrainedForeignId('updated_by'));
            }
        }
        Schema::table('organizations', fn (Blueprint $table) => $table->dropColumn(['facebook_url', 'tiktok_url', 'instagram_url']));
        Schema::table('other_income', fn (Blueprint $table) => $table->dropColumn(['status', 'cancel_reason']));
        Schema::table('account_transfers', fn (Blueprint $table) => $table->dropColumn(['status', 'reversal_reason']));
        Schema::table('accounts', fn (Blueprint $table) => $table->dropColumn(['institution', 'provider']));
        Schema::table('expense_categories', fn (Blueprint $table) => $table->dropColumn(['category', 'default_amount', 'description', 'status']));
        Schema::dropIfExists('shifts');
        if (SqlSchema::isMysql()) {
            DB::statement("UPDATE rooms SET type = 'classroom' WHERE type IN ('office','outdoor')");
            DB::statement("ALTER TABLE rooms MODIFY type ENUM('classroom','lab','hall','library') NOT NULL DEFAULT 'classroom'");
        }
        Schema::table('rooms', fn (Blueprint $table) => $table->dropColumn(['building', 'floor']));
        Schema::table('subjects', fn (Blueprint $table) => $table->dropColumn(['category', 'weekly_periods']));
        Schema::table('levels', fn (Blueprint $table) => $table->dropColumn(['stage', 'status']));
        Schema::table('academic_years', fn (Blueprint $table) => $table->dropColumn(['status', 'terms_count']));
    }
};
