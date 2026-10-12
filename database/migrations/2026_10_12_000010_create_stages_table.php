<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('name', 100);
            $table->string('code', 30)->nullable();
            $table->unsignedInteger('order_no')->default(0);
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['branch_id', 'name']);
            $table->unique(['branch_id', 'code']);
        });

        $now = now();
        $rows = DB::table('levels')->whereNotNull('stage')->where('stage', '!=', '')
            ->select('branch_id', 'stage')->distinct()->orderBy('stage')->get();
        foreach ($rows as $index => $row) {
            DB::table('stages')->insertOrIgnore([
                'branch_id' => $row->branch_id,
                'name' => $row->stage,
                'code' => strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $row->stage), 0, 10)),
                'order_no' => $index + 1,
                'status' => 'active',
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('stages');
    }
};
