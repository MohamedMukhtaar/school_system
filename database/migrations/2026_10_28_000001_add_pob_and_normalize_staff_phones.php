<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('staff', 'pob')) {
            Schema::table('staff', fn (Blueprint $table) => $table->string('pob', 150)->nullable()->after('dob'));
        }
        DB::table('staff')->where('phone', 'like', '+252%')->update(['phone' => DB::raw("SUBSTRING(phone, 5)")]);
    }

    public function down(): void
    {
        if (Schema::hasColumn('staff', 'pob')) {
            Schema::table('staff', fn (Blueprint $table) => $table->dropColumn('pob'));
        }
    }
};
