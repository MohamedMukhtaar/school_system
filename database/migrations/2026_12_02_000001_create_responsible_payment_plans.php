<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('responsible_id')->constrained('responsibles')->restrictOnDelete();
            $table->foreignId('student_id')->constrained('students')->restrictOnDelete();
            $table->foreignId('charge_id')->constrained('charges')->restrictOnDelete();
            $table->decimal('planned_amount', 12, 2);
            $table->decimal('installment_amount', 12, 2);
            $table->unsignedSmallInteger('installments');
            $table->enum('frequency', ['weekly', 'monthly'])->default('monthly');
            $table->date('start_date');
            $table->enum('status', ['active', 'completed', 'cancelled'])->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['responsible_id', 'status']);
            $table->index(['charge_id', 'status']);
        });

        Schema::table('receipts', function (Blueprint $table) {
            $table->foreignId('responsible_id')->nullable()->after('student_id')->constrained('responsibles')->nullOnDelete();
            $table->foreignId('payment_plan_id')->nullable()->after('responsible_id')->constrained('payment_plans')->nullOnDelete();
            $table->index(['responsible_id', 'payment_date'], 'idx_receipts_responsible_date');
        });
    }

    public function down(): void
    {
        Schema::table('receipts', function (Blueprint $table) {
            $table->dropIndex('idx_receipts_responsible_date');
            $table->dropConstrainedForeignId('payment_plan_id');
            $table->dropConstrainedForeignId('responsible_id');
        });
        Schema::dropIfExists('payment_plans');
    }
};
