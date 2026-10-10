<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/* Examinations match their tables:
   - results.term_id is filled from the exam (report cards are built per term)
   - report_cards.updated_by ("Who" column) */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('UPDATE results r JOIN exams e ON e.id = r.exam_id SET r.term_id = e.term_id WHERE r.term_id IS NULL AND e.term_id IS NOT NULL');
        if (! Schema::hasColumn('report_cards', 'updated_by')) {
            Schema::table('report_cards', fn (Blueprint $table) => $table->foreignId('updated_by')->nullable()->after('published_at')->constrained('users')->nullOnDelete());
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('report_cards', 'updated_by')) {
            Schema::table('report_cards', fn (Blueprint $table) => $table->dropConstrainedForeignId('updated_by'));
        }
    }
};
