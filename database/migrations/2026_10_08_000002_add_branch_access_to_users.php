<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/* schema.sql §2 — AUTH.
   roles / permissions / role_permissions / user_roles / user_permissions are NOT created:
   Spatie already provides them (roles, permissions, role_has_permissions, model_has_roles,
   model_has_permissions). The users table already exists, so it is extended instead of recreated:
     schema users.password_hash -> users.password (existing)
     schema users.avatar        -> users.profile_image (existing)
     schema users.status        -> users.status (existing: active / inactive / suspended)
   New here: users.branch_id (default branch after login), username, last_login_at,
   and the user_branch pivot (which branches a user may open, with a per-branch role). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('branch_id')->nullable()->after('id')->constrained('branches')->nullOnDelete();
            $table->string('username', 100)->nullable()->unique()->after('name');
            $table->timestamp('last_login_at')->nullable()->after('status');
            $table->index('status');
        });

        Schema::create('user_branch', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained('branches')->cascadeOnDelete();
            $table->foreignId('role_id')->nullable()->constrained('roles')->nullOnDelete();
            $table->boolean('is_primary')->default(false);
            $table->date('joined_at')->nullable();
            $table->timestamps();
            $table->primary(['user_id', 'branch_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_branch');
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('branch_id');
            $table->dropUnique(['username']);
            $table->dropIndex(['status']);
            $table->dropColumn(['username', 'last_login_at']);
        });
    }
};
