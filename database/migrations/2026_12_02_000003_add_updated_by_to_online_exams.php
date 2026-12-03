<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Adds the editor audit field without touching any existing online exam data. */
return new class extends Migration {
    public function up(): void
    {
        if (! Schema::hasColumn('online_exams', 'updated_by')) {
            Schema::table('online_exams', function (Blueprint $table) {
                $table->foreignId('updated_by')->nullable()->after('created_by')->constrained('users')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('online_exams', 'updated_by')) {
            Schema::table('online_exams', function (Blueprint $table) {
                $table->dropConstrainedForeignId('updated_by');
            });
        }
    }
};
