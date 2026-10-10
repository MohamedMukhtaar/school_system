<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('title');
            $table->string('audience', 100)->nullable();
            $table->date('notice_date');
            $table->longText('body');
            $table->text('conclusion')->nullable();
            $table->string('signatory', 150)->nullable();
            $table->enum('status', ['draft', 'published', 'archived'])->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        $names = collect(['view', 'create', 'edit', 'delete'])->map(fn ($action) => "$action notices")->all();
        foreach ($names as $name) Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        Role::where('name', 'admin')->first()?->givePermissionTo($names);
    }

    public function down(): void
    {
        Schema::dropIfExists('notices');
        Permission::whereIn('name', ['view notices', 'create notices', 'edit notices', 'delete notices'])->delete();
    }
};
