<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('students')->where('phone', 'like', '+252%')->update(['phone' => DB::raw("SUBSTRING(phone, 5)")]);
        DB::table('students')->where('mother_phone', 'like', '+252%')->update(['mother_phone' => DB::raw("SUBSTRING(mother_phone, 5)")]);

        if (Schema::hasColumn('students', 'email')) {
            Schema::table('students', fn (Blueprint $table) => $table->dropColumn('email'));
        }
    }

    public function down(): void
    {
        if (! Schema::hasColumn('students', 'email')) {
            Schema::table('students', fn (Blueprint $table) => $table->string('email', 150)->nullable());
        }
    }
};
