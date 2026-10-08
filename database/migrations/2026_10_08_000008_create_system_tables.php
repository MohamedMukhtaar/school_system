<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/* schema.sql §17 — system.
   CONFLICTS resolved:
   - settings      -> the existing "settings" table (mail / provider config, slug based) stays as it is;
                      schema key/value settings per branch become "branch_settings" (branch_id NULL = global).
   - notifications -> "user_notifications", because "notifications" is Laravel's own table name
                      (User uses the Notifiable trait).
   - audit_logs    -> not created: Spatie "activity_log" already records who changed what (old/new values in
                      properties, causer, subject). It gets branch_id + ip_address so it covers audit_logs. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('branch_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->nullable()->constrained('branches')->cascadeOnDelete();
            $table->string('key', 100);
            $table->text('value')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('branch_key')->default(0);   // helper, filled by trigger
            $table->unique(['branch_key', 'key'], 'uq_branch_settings');
        });

        Schema::create('user_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->text('message')->nullable();
            $table->string('type', 50)->nullable();
            $table->boolean('is_read')->default(false);
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'is_read', 'created_at'], 'idx_notif_unread');
        });

        Schema::create('message_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->nullable()->constrained('branches')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('recipient', 150)->nullable();
            $table->enum('type', ['sms', 'email', 'push']);
            $table->string('subject')->nullable();
            $table->text('message')->nullable();
            $table->enum('status', ['sent', 'failed', 'pending'])->default('pending')->index('idx_msg_status');
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();
        });

        Schema::table(config('activitylog.table_name', 'activity_log'), function (Blueprint $table) {
            $table->foreignId('branch_id')->nullable()->after('id')->constrained('branches')->nullOnDelete();
            $table->string('ip_address', 45)->nullable();
            $table->index(['subject_type', 'subject_id'], 'idx_audit_table_record');
            $table->index('created_at', 'idx_audit_created');
        });
    }

    public function down(): void
    {
        Schema::table(config('activitylog.table_name', 'activity_log'), function (Blueprint $table) {
            $table->dropIndex('idx_audit_table_record');
            $table->dropIndex('idx_audit_created');
            $table->dropConstrainedForeignId('branch_id');
            $table->dropColumn('ip_address');
        });
        Schema::dropIfExists('message_logs');
        Schema::dropIfExists('user_notifications');
        Schema::dropIfExists('branch_settings');
    }
};
