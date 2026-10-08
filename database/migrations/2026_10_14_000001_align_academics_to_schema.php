<?php

use App\Support\SqlSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (SqlSchema::isMysql()) {
            DB::table('rooms')->whereIn('type', ['office', 'outdoor'])->update(['type' => 'classroom']);
            DB::statement("ALTER TABLE rooms MODIFY type ENUM('classroom','lab','hall','library') NOT NULL DEFAULT 'classroom'");
        }
        Schema::table('rooms', fn (Blueprint $table) => $table->dropColumn(['building', 'floor']));
        Schema::table('academic_years', fn (Blueprint $table) => $table->dropColumn(['status', 'terms_count']));
    }

    public function down(): void
    {
        Schema::table('academic_years', function (Blueprint $table) {
            $table->enum('status', ['active', 'upcoming', 'closed'])->default('upcoming')->after('is_current');
            $table->unsignedTinyInteger('terms_count')->default(3)->after('status');
        });
        Schema::table('rooms', function (Blueprint $table) {
            $table->string('building', 100)->nullable()->after('type');
            $table->string('floor', 50)->nullable()->after('building');
        });
    }
};
