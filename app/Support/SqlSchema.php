<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Small helpers for the parts of database/schema.sql that Laravel's schema
 * builder does not cover: CHECK constraints, triggers and stored procedures.
 * They only run on MySQL / MariaDB (XAMPP); on other drivers they are skipped
 * so tests on SQLite still work.
 */
class SqlSchema
{
    public static function isMysql(): bool
    {
        return in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true);
    }

    /** ALTER TABLE … ADD CONSTRAINT name CHECK (expr) */
    public static function check(string $table, string $name, string $expression): void
    {
        if (self::isMysql()) {
            DB::statement("ALTER TABLE `{$table}` ADD CONSTRAINT `{$name}` CHECK ({$expression})");
        }
    }

    /** Several checks on one table: ['chk_name' => 'expr', …] */
    public static function checks(string $table, array $checks): void
    {
        foreach ($checks as $name => $expression) {
            self::check($table, $name, $expression);
        }
    }

    /** Run a CREATE TRIGGER / CREATE PROCEDURE body (no DELIMITER needed through PDO). */
    public static function unprepared(string $sql): void
    {
        if (self::isMysql()) {
            DB::unprepared($sql);
        }
    }
}
