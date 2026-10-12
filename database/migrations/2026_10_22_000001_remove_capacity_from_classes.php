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
            DB::statement('ALTER TABLE classes DROP CONSTRAINT chk_classes_count');
            DB::statement('ALTER TABLE classes DROP CONSTRAINT chk_classes_capacity');
        }

        Schema::table('classes', fn (Blueprint $table) => $table->dropColumn('capacity'));
        SqlSchema::check('classes', 'chk_classes_count', 'current_count >= 0');
    }

    public function down(): void
    {
        if (SqlSchema::isMysql()) {
            DB::statement('ALTER TABLE classes DROP CONSTRAINT chk_classes_count');
        }

        Schema::table('classes', fn (Blueprint $table) => $table->integer('capacity')->default(0)->after('order_no'));
        SqlSchema::checks('classes', [
            'chk_classes_capacity' => 'capacity >= 0',
            'chk_classes_count' => 'current_count >= 0 AND (capacity = 0 OR current_count <= capacity)',
        ]);
    }
};
