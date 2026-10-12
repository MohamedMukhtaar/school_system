<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('classes', 'description')) {
            Schema::table('classes', fn (Blueprint $table) => $table->dropColumn('description'));
        }
    }

    public function down(): void
    {
        if (! Schema::hasColumn('classes', 'description')) {
            Schema::table('classes', fn (Blueprint $table) => $table->string('description')->nullable());
        }
    }
};
