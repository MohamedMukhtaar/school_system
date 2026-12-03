<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Student intake information used by the admissions form, register and spreadsheet import. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->enum('admission_type', ['new', 'transfer'])->default('new')->after('admission_date');
            $table->string('previous_school', 150)->nullable()->after('admission_type');
            $table->boolean('has_disability')->default(false)->after('previous_school');
            $table->string('disability_details', 255)->nullable()->after('has_disability');
            $table->enum('student_category', ['regular', 'refugee'])->default('regular')->after('disability_details');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn(['admission_type', 'previous_school', 'has_disability', 'disability_details', 'student_category']);
        });
    }
};
