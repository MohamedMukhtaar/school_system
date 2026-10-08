<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/* Everything the screens remember is kept in the database:
   - users.preferences: theme (light / dark / system) and language chosen in the header
   - user_notifications.link: the page a notification opens (bell in the header) */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->json('preferences')->nullable()->after('status'));
        Schema::table('user_notifications', function (Blueprint $table) {
            $table->foreignId('branch_id')->nullable()->after('user_id')->constrained('branches')->nullOnDelete();
            $table->string('link')->nullable()->after('type');
        });
    }

    public function down(): void
    {
        Schema::table('user_notifications', function (Blueprint $table) {
            $table->dropConstrainedForeignId('branch_id');
            $table->dropColumn('link');
        });
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('preferences'));
    }
};
