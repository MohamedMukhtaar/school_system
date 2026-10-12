<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('subjects', 'credit_hours')) {
            return;
        }

        if (in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true)) {
            try {
                DB::statement('ALTER TABLE `subjects` DROP CHECK `chk_subjects_credit`');
            } catch (Throwable) {
                try {
                    DB::statement('ALTER TABLE `subjects` DROP CONSTRAINT `chk_subjects_credit`');
                } catch (Throwable) {
                    // The constraint may not exist on databases created from the updated base schema.
                }
            }
        }

        Schema::table('subjects', fn (Blueprint $table) => $table->dropColumn('credit_hours'));
    }

    public function down(): void
    {
        if (! Schema::hasColumn('subjects', 'credit_hours')) {
            Schema::table('subjects', fn (Blueprint $table) => $table->decimal('credit_hours', 4, 2)->default(0));
        }
    }
};
