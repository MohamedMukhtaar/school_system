<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('periods')) {
            Schema::table('timetable', fn (Blueprint $table) => $table->dropForeign('fk_timetable_period'));
            Schema::drop('periods');
        }
        Permission::query()->whereIn('name', ['view periods', 'create periods', 'edit periods', 'delete periods'])->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // Periods intentionally remain part of timetable rows, matching schema.sql.
    }
};
