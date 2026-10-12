<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /** A class is permanent; its academic year belongs to assignments and enrollments. */
    public function up(): void
    {
        $relations = [
            'class_subjects' => 'cascade', 'teacher_classes' => 'cascade',
            'student_enrollments' => 'restrict', 'class_form_masters' => 'cascade',
            'class_leaders' => 'cascade', 'syllabus' => 'restrict',
            'timetable' => 'cascade', 'student_attendance' => 'restrict',
            'results' => 'restrict', 'report_cards' => 'restrict',
        ];

        foreach ($relations as $tableName => $delete) {
            $composite = "{$tableName}_class_id_academic_year_id_foreign";
            $single = "{$tableName}_class_id_foreign";
            if ($this->foreignExists($tableName, $composite)) {
                Schema::table($tableName, fn (Blueprint $table) => $table->dropForeign($composite));
            }
            if (! $this->foreignExists($tableName, $single)) {
                Schema::table($tableName, function (Blueprint $table) use ($delete) {
                    $foreign = $table->foreign('class_id')->references('id')->on('classes');
                    $delete === 'cascade' ? $foreign->cascadeOnDelete() : $foreign->restrictOnDelete();
                });
            }
        }

        if (! $this->indexExists('classes', 'classes_branch_id_index')) {
            Schema::table('classes', fn (Blueprint $table) => $table->index('branch_id'));
        }
        if ($this->foreignExists('classes', 'classes_academic_year_id_branch_id_foreign')) {
            Schema::table('classes', fn (Blueprint $table) => $table->dropForeign('classes_academic_year_id_branch_id_foreign'));
        }
        if ($this->indexExists('classes', 'classes_branch_id_academic_year_id_name_unique')) {
            Schema::table('classes', fn (Blueprint $table) => $table->dropUnique('classes_branch_id_academic_year_id_name_unique'));
        }
        if ($this->indexExists('classes', 'classes_id_academic_year_id_unique')) {
            Schema::table('classes', fn (Blueprint $table) => $table->dropUnique('classes_id_academic_year_id_unique'));
        }
        if (Schema::hasColumn('classes', 'academic_year_id')) {
            Schema::table('classes', fn (Blueprint $table) => $table->dropColumn('academic_year_id'));
        }
        if (! $this->indexExists('classes', 'classes_branch_id_name_unique')) {
            Schema::table('classes', fn (Blueprint $table) => $table->unique(['branch_id', 'name']));
        }
    }

    public function down(): void
    {
        throw new RuntimeException('This conversion cannot be reversed automatically because permanent classes can serve multiple academic years.');
    }

    private function foreignExists(string $table, string $name): bool
    {
        return DB::table('information_schema.TABLE_CONSTRAINTS')
            ->whereRaw('CONSTRAINT_SCHEMA = DATABASE()')->where('TABLE_NAME', $table)
            ->where('CONSTRAINT_NAME', $name)->where('CONSTRAINT_TYPE', 'FOREIGN KEY')->exists();
    }

    private function indexExists(string $table, string $name): bool
    {
        return collect(DB::select("SHOW INDEX FROM `{$table}` WHERE Key_name = ?", [$name]))->isNotEmpty();
    }
};
