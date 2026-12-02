<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Store an independently hashed lock PIN; never store the plain PIN. */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'lock_pin')) {
                $table->string('lock_pin')->nullable()->after('password');
            }
            if (! Schema::hasColumn('users', 'lock_uses_login_password')) {
                $table->boolean('lock_uses_login_password')->default(false)->after('lock_pin');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'lock_uses_login_password')) {
                $table->dropColumn('lock_uses_login_password');
            }
            if (Schema::hasColumn('users', 'lock_pin')) {
                $table->dropColumn('lock_pin');
            }
        });
    }
};
