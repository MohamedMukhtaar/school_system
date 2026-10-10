<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::statement('UPDATE staff s INNER JOIN users u ON LOWER(u.email) = LOWER(s.email) SET s.user_id = u.id WHERE s.user_id IS NULL AND s.email IS NOT NULL');
    }

    public function down(): void
    {
        // Existing account links are valid relationships and are not removed on rollback.
    }
};
