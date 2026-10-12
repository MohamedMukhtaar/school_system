<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('periods', 'shift_id')) {
            Schema::table('periods', function (Blueprint $table) {
                $table->foreignId('shift_id')->nullable()->after('branch_id')->constrained('shifts')->restrictOnDelete();
            });
        }

        foreach (DB::table('branches')->pluck('id') as $branchId) {
            $morning = DB::table('shifts')->where('branch_id', $branchId)->where('start_time', '<', '12:00:00')->orderBy('start_time')->value('id');
            $afternoon = DB::table('shifts')->where('branch_id', $branchId)->where('start_time', '>=', '12:00:00')->orderBy('start_time')->value('id');
            if (! $morning || ! $afternoon) {
                continue;
            }

            $rows = [
                [$morning, 'Period 1', 1, '07:30:00', '08:15:00', 'lesson'],
                [$morning, 'Period 2', 2, '08:15:00', '09:00:00', 'lesson'],
                [$morning, 'Period 3', 3, '09:00:00', '09:45:00', 'lesson'],
                [$morning, 'Morning Break', 4, '09:45:00', '10:05:00', 'break'],
                [$morning, 'Period 4', 5, '10:05:00', '10:50:00', 'lesson'],
                [$morning, 'Period 5', 6, '10:50:00', '11:35:00', 'lesson'],
                [$morning, 'Period 6', 7, '11:35:00', '12:20:00', 'lesson'],
                [$afternoon, 'Period 7', 8, '13:00:00', '13:45:00', 'lesson'],
                [$afternoon, 'Period 8', 9, '13:45:00', '14:30:00', 'lesson'],
                [$afternoon, 'Period 9', 10, '14:30:00', '15:15:00', 'lesson'],
                [$afternoon, 'Afternoon Break', 11, '15:15:00', '15:30:00', 'break'],
                [$afternoon, 'Period 10', 12, '15:30:00', '16:15:00', 'lesson'],
                [$afternoon, 'Period 11', 13, '16:15:00', '17:00:00', 'lesson'],
            ];

            foreach ($rows as [$shiftId, $name, $number, $start, $end, $type]) {
                DB::table('periods')->updateOrInsert(
                    ['branch_id' => $branchId, 'period_no' => $number],
                    ['shift_id' => $shiftId, 'name' => $name, 'start_time' => $start, 'end_time' => $end, 'type' => $type, 'status' => 'active', 'updated_at' => now(), 'created_at' => now()]
                );
            }
        }

        // A fresh database may not have shifts yet. Remove legacy unassigned
        // defaults; periods will be created after the school configures shifts.
        DB::table('periods')->whereNull('shift_id')->delete();
        Schema::table('periods', fn (Blueprint $table) => $table->unsignedBigInteger('shift_id')->nullable(false)->change());
    }

    public function down(): void
    {
        if (Schema::hasColumn('periods', 'shift_id')) {
            Schema::table('periods', fn (Blueprint $table) => $table->dropConstrainedForeignId('shift_id'));
        }
    }
};
