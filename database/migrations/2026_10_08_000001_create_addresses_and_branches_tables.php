<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/* schema.sql §1 — addresses & branches.
   Multi-branch: every branch belongs to the organization (organizations table already exists). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('addresses', function (Blueprint $table) {
            $table->id();
            $table->string('line1')->nullable();
            $table->string('line2')->nullable();
            $table->string('district', 100)->nullable();
            $table->string('village', 100)->nullable();   // used by the student / parent forms
            $table->string('area', 100)->nullable();      // used by the student / parent forms
            $table->string('city', 100)->nullable();
            $table->string('region', 100)->nullable();
            $table->string('country', 100)->nullable()->default('Somalia');
            $table->string('postal_code', 20)->nullable();
            $table->timestamps();
            $table->index(['district', 'village', 'area']);
        });

        Schema::create('branches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->nullable()->constrained('organizations')->nullOnDelete();
            $table->string('name', 150);
            $table->string('code', 50)->unique();
            $table->string('phone', 30)->nullable();
            $table->string('email', 150)->nullable();
            $table->foreignId('address_id')->nullable()->constrained('addresses')->nullOnDelete();
            $table->unsignedBigInteger('manager_staff_id')->nullable();   // FK added after staff exists
            $table->enum('status', ['active', 'inactive'])->default('active')->index();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('branches');
        Schema::dropIfExists('addresses');
    }
};
