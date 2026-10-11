# API tests (MySQL only)

The feature tests use a dedicated MySQL database because the production schema relies on MySQL generated columns, checks, foreign keys, and triggers.

1. Copy `.env.testing.example` to `.env.testing` and set the same MySQL credentials used by the local server.
2. Create an empty database named `school_testing` using `utf8mb4`.
3. Run `php artisan test`.

The test bootstrap refuses to run unless `DB_CONNECTION=mysql` and the database name ends in `_test` or `_testing`. `RefreshDatabase` rebuilds this database during the suite, so never point it at development or production data.
