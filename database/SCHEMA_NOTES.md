# schema.sql → Laravel migrations

`database/schema.sql` is implemented by the migrations `2026_10_08_000001` … `000010`.
Run on XAMPP (MariaDB): `php artisan migrate` (existing data is kept) — or `php artisan migrate:fresh --seed` for a clean database.

## Conflicts and how they were solved

| schema.sql | Already in the project | Solution |
|---|---|---|
| roles, permissions, role_permissions, user_roles, user_permissions | Spatie: roles, permissions, role_has_permissions, model_has_roles, model_has_permissions | Not created — Spatie tables are used |
| users | users (name, email, password, profile_image, status …) | Extended: `branch_id`, `username`, `last_login_at` (password_hash = password, avatar = profile_image) |
| jobs (job positions) | `jobs` = Laravel queue table | Created as **`job_titles`** (staff.job_id → job_titles) |
| settings (branch key/value) | `settings` (mail / provider config) | Created as **`branch_settings`** (branch_id NULL = global) |
| notifications | Laravel's own `notifications` name (Notifiable) | Created as **`user_notifications`** |
| audit_logs | Spatie `activity_log` | Not created — activity_log gets `branch_id` + `ip_address` |

## IDs
Laravel uses `BIGINT UNSIGNED` ids, so every key in the schema is BIGINT (schema used INT). Same relations, same rules.

## Added for the existing screens
- addresses: `village`, `area` · students: `pob` · levels: `code` · exams: `code`
- fee_structures: `level_id` (fee per level), `is_required`, `status`
- charges: `period`, `tax`, `discount_note`, `fee_structure_id` (total = amount − discount + tax + fine)
- receipts: `status` (cancel instead of delete) · expenses: `expense_no`, `status`, `approved_by` · payroll: `payroll_no`
- Pricing Engine: `discount_schemes`, `student_discounts`, `tax_rules`
- responsibles: one parent per phone per branch

## Kept from schema.sql
All CHECK constraints, composite keys (class ↔ academic year ↔ branch), generated columns
(charges.total_amount / balance, payroll.net_salary, results.percentage …) and every trigger / procedure
(charge status, paid amounts, account balances, payroll items, class counts, exam clashes, timetable clashes).

## Multi-branch
- Header `X-Branch-Id: <id>` on API calls (or `all` with the "view all branches" permission); without it the user's default branch is used.
- Users open branches listed in `user_branch` (per-branch role) — `manage branches` permission manages them.
- Models with `branch_id` are filtered automatically (`BelongsToBranch`); child tables are filtered through their parent.
- Existing users are placed in "Main Branch" by the migration.

## API
`/api/v1/branches` · `/api/v1/school/{resource}` (list of resources in `config/school.php`) ·
`POST /api/v1/school/charges/from-structure` · `POST /api/v1/school/payments` · `GET /api/v1/school/students/{id}/statement`

## Phase 2 — settings and lookup tables on the database (migration 2026_10_09_000001)
Screens now saved in MySQL instead of the browser:
- **Settings:** Organization (incl. logos, Facebook/TikTok/Instagram), Branches (+ who can open each branch),
  Payment Configurations (accounts, money transfers, other income, WAAFI — the API key is stored encrypted as `waafi.secret`),
  Grading System, Numbering & References (the server numbers records with the same rules).
- **Lookup tables (no foreign keys except the branch):** Academic Years, Levels, Subjects, Rooms, Shifts (new table),
  Parents (`responsibles`), Addresses, Expense Charges (`expense_categories`).
- **Pricing Engine:** Discounts & Scholarships (`discount_schemes`), Tax (`tax_rules`), discount limits (`branch_settings` → `pricing.policy`).

Columns added so the screens fit: academic_years.status/terms_count, levels.stage/status, subjects.category/weekly_periods,
rooms.building/floor (+ office/outdoor types), expense_categories.category/default_amount/description/status,
accounts.institution/provider, account_transfers.status (reversed), other_income.status (cancelled), and `updated_by`
("Who" column). A reversed transfer / cancelled income no longer counts in the account balance.

API: `GET /api/v1/school/settings`, `PUT /api/v1/school/settings/{key}`, `PUT /api/v1/school/grading-scales/replace`.
A new branch starts with the current academic year, Grade 1–12, fee types, accounts, grading scale and expense categories.

Still in the browser until the next phase (tables with foreign keys): students, teachers/staff, classes, enrollments,
attendance, exams, results, fees, expenses, payroll, student discounts.

## Phase 3 — linked tables on the database (migration 2026_10_10_000001)
Now saved in MySQL: students, teachers & staff (one `staff` table, `staff_type` = teacher or other), departments (new),
classes (+ section, room, shift, class teacher via `class_form_masters`), student classes (`student_enrollments`),
subject classes (`teacher_classes`), timetable, exams (+ max / pass marks in `exam_settings`), exam schedules
(+ invigilator in `exam_invigilators`), exam registrations (new), results, student & staff attendance, leave
(`staff_leaves` now also holds student leave), fee structure, student charges (`charges`), student payments
(`receipts`, one payment can cover several charges), expenses, expense payments (new), payroll and student discounts.

- Screens still show the reference numbers as record ids (STU-2026-001, EMP-2026-0001, class code G6A, EXM-2026-001,
  INV-…, RCPT-…, EXP-…, EPY-…, PAY-…); the API also accepts / returns the database ids.
- Bulk saves (attendance, marks, timetable, charges): `POST /api/v1/school/{resource}/bulk`.
- Sample data: `php artisan db:seed --class=DemoSeeder` (only on a branch without students).
- Still kept in the browser: library, transport, announcements / events / messages, graduation history and the local trash list.

## Phase 4 — trash, activity logs and graduation on the database (migration 2026_10_11_000001)
- **Trash** (`GET /api/v1/school/trash`, `POST /trash/{id}/restore`, `DELETE /trash/{id}`): built from the activity log —
  every delete keeps who, when and the reason typed. Records with soft delete (students, staff, classes, subjects, rooms,
  parents, users, roles …) can be restored; others stay as history.
- **Activity Logs** (`GET /api/v1/school/activity`): real entries with old / new values, IP address and branch (the page
  showed sample rows before).
- **Graduation** (`graduations` table, `GET|POST /api/v1/school/graduations`, `DELETE /graduations/{id}` to undo).
- The browser no longer keeps its own copies of database tables (old demo data is cleared on first load).

## Removed (no table in the database)
Library (books, members, issues), Transport (vehicles, routes, drivers), Communication (announcements, events, messages),
the browser-only trash list, the sample WAAFI gateway transactions and all browser demo data. Account balances on
Settings → Payment Configurations now come from the database (`accounts.current_balance`).

## Everything saved in the database (migration 2026_10_12_000001)
- The browser keeps only the login session, the chosen branch and the remembered login email; all school data,
  settings and numbering rules come from the API. Old browser copies are removed on first load.
- **Theme and language** chosen in the header are saved on the user (`users.preferences`, `PUT /api/v1/auth/preferences`).
- **Notifications** (bell in the header, table `user_notifications`): `GET /api/v1/school/notifications`,
  `POST /notifications/{id}/read`, `POST /notifications/read-all`. A pending leave request notifies users with
  "edit staff", a pending expense notifies users with "edit finance"; the approval or rejection notifies the requester.
- Roles show who created them from the activity log; the Organization page starts empty instead of sample values.

## Faster start-up
- `POST /api/v1/school/batch` returns many lists in one request (`{"requests":[{"resource":"students","query":""}, …]}`);
  a list the user may not view comes back as `null` instead of failing.
- The app opens after ONE request for the lists and people; the large tables (attendance, results, timetable, charges,
  payments, payroll) arrive in a second request in the background.
- With `php artisan serve`, add `PHP_CLI_SERVER_WORKERS=4` to `.env` so requests are answered in parallel.

## Examinations and menus (migration 2026_10_16_000001)
- Examinations menu = one page per table: Exams (`exams` + `exam_settings`), Exam Schedules (`exam_schedules` +
  `exam_invigilators`, main and assistant), Exam Attendance (`exam_attendance`), Exam Results (`results`),
  Report Cards (`report_cards`, built with `POST /api/v1/school/report-cards/generate`) and Certificates (`certificates`).
- `results.term_id` is filled from the exam; report cards keep their remarks and draft / published status when rebuilt.
- Every sidebar menu and submenu has the same name as the page and table it opens; old addresses redirect.
- `POST /school/batch` accepts a `key` per request, so one table can be loaded twice with different filters (teachers / staff).

## Class changes, promotion, exam planning and marks sheets (migrations 2026_10_17, 2026_10_18)
- **Departments removed** (not in schema.sql): the departments table and staff.department.
- **Class Changes** (Enrollments → Class Changes, table `transfers`):
  `POST /school/students/{id}/change-class` moves one student inside the same year (transfer_type class);
  `POST /school/promotions` moves a whole class to a class of the next grade in the next academic year (transfer_type academic):
  the old enrollment becomes `promoted`, a new one is created, and the new class (e.g. Grade 7 - A) is made when it does not exist.
  `POST /school/transfers/{id}/undo` puts the student back. A student's class is the enrollment of the **current** academic year,
  so a promotion shows when the new year is made current.
- The screens' current academic year follows the year marked current (no longer fixed to 2026/27). Classes belong to one year.
- **Exam Schedules → Generate Schedule** (`POST /school/exams/{id}/generate-schedule`): every class gets each of its subjects once
  on the chosen week days and sessions, a grade sits the same paper together, no class has two papers at once, and every paper
  gets a free invigilator who does not teach that subject to the class.
- **Exam Seating** (new table `exam_seating`, `POST /school/exams/{id}/seating`): every student gets a room and seat (classes mixed
  or class by class, up to the room capacity). Prints: one sheet per class (part 1 papers, part 2 each student's room and seat),
  room door lists and student exam cards.
- **Exam Results → Marks Sheets**: one Excel sheet per class and subject with the students listed; the teacher fills the Marks
  column and the sheet is uploaded back (checked: right exam/subject/class, marks between 0 and the maximum).
