<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        DB::unprepared('DROP TRIGGER IF EXISTS trg_exam_schedules_bi');
        DB::unprepared('DROP TRIGGER IF EXISTS trg_exam_schedules_bu');
        DB::unprepared('DROP PROCEDURE IF EXISTS check_exam_clash');
        Schema::dropIfExists('exam_invigilators');
        if (Schema::hasColumn('exam_schedules', 'room_id')) {
            Schema::table('exam_schedules', fn (Blueprint $table) => $table->dropConstrainedForeignId('room_id'));
        }
        DB::unprepared("CREATE PROCEDURE check_exam_clash(IN p_id BIGINT UNSIGNED, IN p_class_id BIGINT UNSIGNED, IN p_date DATE, IN p_start TIME, IN p_end TIME, IN p_status VARCHAR(20))
            BEGIN IF p_status <> 'cancelled' AND EXISTS (SELECT 1 FROM exam_schedules WHERE class_id=p_class_id AND exam_date=p_date AND status<>'cancelled' AND id<>IFNULL(p_id,0) AND start_time<p_end AND end_time>p_start)
            THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='This class already has an exam at this time'; END IF; END");
        DB::unprepared('CREATE TRIGGER trg_exam_schedules_bi BEFORE INSERT ON exam_schedules FOR EACH ROW BEGIN CALL check_exam_clash(NULL,NEW.class_id,NEW.exam_date,NEW.start_time,NEW.end_time,NEW.status); END');
        DB::unprepared('CREATE TRIGGER trg_exam_schedules_bu BEFORE UPDATE ON exam_schedules FOR EACH ROW BEGIN CALL check_exam_clash(NEW.id,NEW.class_id,NEW.exam_date,NEW.start_time,NEW.end_time,NEW.status); END');
    }

    public function down(): void
    {
        DB::unprepared('DROP TRIGGER IF EXISTS trg_exam_schedules_bi');
        DB::unprepared('DROP TRIGGER IF EXISTS trg_exam_schedules_bu');
        DB::unprepared('DROP PROCEDURE IF EXISTS check_exam_clash');
        Schema::table('exam_schedules', fn (Blueprint $table) => $table->foreignId('room_id')->nullable()->constrained('rooms')->nullOnDelete());
        Schema::create('exam_invigilators', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exam_schedule_id')->constrained('exam_schedules')->cascadeOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->enum('role', ['main', 'assistant'])->default('main');
            $table->timestamps();
            $table->unique(['exam_schedule_id', 'staff_id']);
        });
    }
};
