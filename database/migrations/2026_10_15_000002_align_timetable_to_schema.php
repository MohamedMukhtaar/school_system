<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('timetable', fn (Blueprint $table) => $table->dropColumn(['kind', 'activity']));
    }

    public function down(): void
    {
        Schema::table('timetable', function (Blueprint $table) {
            $table->enum('kind', ['lesson', 'non_teaching'])->default('lesson')->after('room_id');
            $table->string('activity')->nullable()->after('kind');
        });
    }
};
