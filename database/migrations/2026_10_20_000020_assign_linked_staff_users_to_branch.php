<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::table('staff')->whereNotNull('user_id')->orderBy('id')->get(['user_id', 'branch_id'])->each(function ($staff) {
            DB::table('users')->where('id', $staff->user_id)->update(['branch_id' => $staff->branch_id]);
            DB::table('user_branch')->updateOrInsert(
                ['user_id' => $staff->user_id, 'branch_id' => $staff->branch_id],
                ['is_primary' => true, 'joined_at' => now()->toDateString(), 'updated_at' => now(), 'created_at' => now()],
            );
        });
    }

    public function down(): void
    {
        // Branch access is valid account data and is intentionally preserved.
    }
};
