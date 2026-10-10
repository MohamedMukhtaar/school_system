<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['students' => 'photo', 'staff' => 'photo', 'users' => 'profile_image'] as $table => $column) {
            DB::table($table)
                ->where($column, 'like', '%/storage/%')
                ->orderBy('id')
                ->each(function ($row) use ($table, $column) {
                    $value = (string) $row->{$column};
                    $position = strpos($value, '/storage/');
                    if ($position !== false && ! str_starts_with($value, '/storage/')) {
                        DB::table($table)->where('id', $row->id)->update([
                            $column => substr($value, $position),
                        ]);
                    }
                });
        }
    }

    public function down(): void
    {
        // Relative public paths are valid on every host and should not be reverted.
    }
};
