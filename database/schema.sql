-- =========================================================
-- SCHOOL ERP — MariaDB 10.4+ / XAMPP 8.2.12 (phpMyAdmin ready)
-- La beddelay laga soo bilaabo PostgreSQL VERSION 2 — isla 59 tables,
-- isla columns, isla xeerar (constraints + business logic).
--
-- Waxa u dhigma PostgreSQL -> MySQL:
--  * CREATE TYPE ... ENUM        -> ENUM column kasta gudihiisa
--  * IDENTITY                    -> AUTO_INCREMENT
--  * TIMESTAMPTZ                 -> TIMESTAMP (MySQL wuxuu ku kaydiyaa UTC)
--  * JSONB                       -> JSON
--  * updated_at triggers         -> ON UPDATE CURRENT_TIMESTAMP
--  * UNIQUE NULLS NOT DISTINCT   -> helper generated column IFNULL(col,0) + UNIQUE
--  * Partial UNIQUE (WHERE ...)  -> helper generated column IF(cond,col,NULL) + UNIQUE
--    (helper columns: *_key — si toos ah ayay u xisaabmaan, INSERT-ka ha ku darin)
--  * EXCLUDE USING gist          -> BEFORE INSERT/UPDATE triggers (SIGNAL)
--  * btree_gist extension        -> looma baahna
--  * PL/pgSQL functions          -> stored procedures + triggers
--
-- XAMPP: phpMyAdmin -> New -> database "school_erp" (utf8mb4_general_ci)
--        -> Import -> dooro file-kan -> Go
-- ama:   C:\xampp\mysql\bin\mysql -u root school_erp < school_erp_mariadb.sql
-- =========================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

-- =========================================================
-- PART 1: TABLES
-- =========================================================

-- ---------- 1. ADDRESSES & BRANCHES ----------

CREATE TABLE addresses (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  line1        VARCHAR(255),
  line2        VARCHAR(255),
  district     VARCHAR(100),
  city         VARCHAR(100),
  region       VARCHAR(100),
  country      VARCHAR(100) DEFAULT 'Somalia',
  postal_code  VARCHAR(20),
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE branches (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(150) NOT NULL,
  code              VARCHAR(50)  NOT NULL UNIQUE,
  phone             VARCHAR(30),
  email             VARCHAR(150),
  address_id        INT,
  manager_staff_id  INT,                          -- FK: PART 2
  status            ENUM('active','inactive') DEFAULT 'active',
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (address_id) REFERENCES addresses(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 2. AUTH ----------

CREATE TABLE roles (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  description  VARCHAR(255),
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE permissions (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(150) NOT NULL UNIQUE,
  module       VARCHAR(100),
  description  VARCHAR(255),
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE role_permissions (
  role_id        INT NOT NULL,
  permission_id  INT NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (role_id)       REFERENCES roles(id)       ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- users.branch_id = branch-ka default-ka ah ee user-ka (login-ka kadib).
-- Branch-yada kale ee uu geli karo: user_branch.
CREATE TABLE users (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  branch_id      INT,
  username       VARCHAR(100) NOT NULL UNIQUE,
  email          VARCHAR(150) UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  avatar         VARCHAR(255),
  status         ENUM('active','inactive','locked') DEFAULT 'active',
  last_login_at  TIMESTAMP NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- user_roles = role-yada guud (system-wide).
-- user_branch.role_id = role-ka user-ku ku leeyahay branch gaar ah.
CREATE TABLE user_roles (
  user_id  INT NOT NULL,
  role_id  INT NOT NULL,
  PRIMARY KEY (user_id, role_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE user_permissions (
  user_id        INT NOT NULL,
  permission_id  INT NOT NULL,
  is_granted     BOOLEAN DEFAULT TRUE,
  PRIMARY KEY (user_id, permission_id),
  FOREIGN KEY (user_id)       REFERENCES users(id)       ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE user_branch (
  user_id     INT NOT NULL,
  branch_id   INT NOT NULL,
  role_id     INT,
  is_primary  BOOLEAN DEFAULT FALSE,
  joined_at   DATE,
  PRIMARY KEY (user_id, branch_id),
  FOREIGN KEY (user_id)   REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id)   REFERENCES roles(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 3. RESPONSIBLES ----------

CREATE TABLE responsibles (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  branch_id   INT NOT NULL,
  user_id     INT UNIQUE,                         -- parent portal
  name        VARCHAR(150) NOT NULL,
  phone1      VARCHAR(30)  NOT NULL,
  phone2      VARCHAR(30),
  state       ENUM('active','inactive') DEFAULT 'active',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id)   REFERENCES users(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 4. JOBS & STAFF ----------

-- jobs.base_salary = mushaharka default-ka ah ee shaqadaas.
-- staff.salary     = mushaharka dhabta ah ee qofka (wuu ka duwanaan karaa).
CREATE TABLE jobs (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  branch_id    INT NOT NULL,
  title        VARCHAR(150) NOT NULL,
  department   VARCHAR(100),
  base_salary  DECIMAL(12,2) DEFAULT 0.00 CHECK (base_salary >= 0),
  description  VARCHAR(255),
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (branch_id, title),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE staff (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  branch_id    INT NOT NULL,
  user_id      INT UNIQUE,
  job_id       INT,
  address_id   INT,
  staff_no     VARCHAR(50) NOT NULL UNIQUE,
  staff_type   ENUM('teacher','admin','accountant','librarian','driver','guard','cleaner','other') DEFAULT 'teacher',
  first_name   VARCHAR(100) NOT NULL,
  last_name    VARCHAR(100) NOT NULL,
  gender       ENUM('male','female') NOT NULL,
  dob          DATE,
  phone        VARCHAR(30),
  email        VARCHAR(150),
  photo        VARCHAR(255),
  joining_date DATE,
  salary       DECIMAL(12,2) DEFAULT 0.00 CHECK (salary >= 0),
  status       ENUM('active','inactive','terminated') DEFAULT 'active',
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id)  REFERENCES branches(id)  ON DELETE RESTRICT,
  FOREIGN KEY (user_id)    REFERENCES users(id)     ON DELETE SET NULL,
  FOREIGN KEY (job_id)     REFERENCES jobs(id)      ON DELETE SET NULL,
  FOREIGN KEY (address_id) REFERENCES addresses(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 5. BUS ----------

CREATE TABLE buses (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  branch_id          INT NOT NULL,
  driver_staff_id    INT,                         -- haddii darawalku shaqaale yahay
  bus_no             VARCHAR(50) NOT NULL,
  plate_no           VARCHAR(50),
  model              VARCHAR(100),
  capacity           INT DEFAULT 0 CHECK (capacity >= 0),
  driver_name        VARCHAR(150),
  driver_phone       VARCHAR(30),
  assistant_name     VARCHAR(150),
  assistant_phone    VARCHAR(30),
  description        VARCHAR(255),
  status             ENUM('active','maintenance','inactive') DEFAULT 'active',
  created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (branch_id, bus_no),
  FOREIGN KEY (branch_id)       REFERENCES branches(id) ON DELETE RESTRICT,
  FOREIGN KEY (driver_staff_id) REFERENCES staff(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 6. STUDENTS ----------

CREATE TABLE students (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  branch_id       INT NOT NULL,
  user_id         INT UNIQUE,
  address_id      INT,
  responsible_id  INT,
  bus_id          INT,
  admission_no    VARCHAR(50) NOT NULL UNIQUE,
  first_name      VARCHAR(100) NOT NULL,
  last_name       VARCHAR(100) NOT NULL,
  gender          ENUM('male','female') NOT NULL,
  dob             DATE,
  blood_group     VARCHAR(10),
  phone           VARCHAR(30),
  email           VARCHAR(150),
  photo           VARCHAR(255),
  mother_name     VARCHAR(150),
  mother_phone    VARCHAR(30),
  bus_fee         DECIMAL(12,2) DEFAULT 0.00 CHECK (bus_fee >= 0),
  admission_date  DATE,
  status          ENUM('active','graduated','transferred','dropped') DEFAULT 'active',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id)      REFERENCES branches(id)     ON DELETE RESTRICT,
  FOREIGN KEY (user_id)        REFERENCES users(id)        ON DELETE SET NULL,
  FOREIGN KEY (address_id)     REFERENCES addresses(id)    ON DELETE SET NULL,
  FOREIGN KEY (responsible_id) REFERENCES responsibles(id) ON DELETE SET NULL,
  FOREIGN KEY (bus_id)         REFERENCES buses(id)        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 7. ACADEMIC STRUCTURE ----------

CREATE TABLE academic_years (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  branch_id    INT NOT NULL,
  name         VARCHAR(50) NOT NULL,
  start_date   DATE NOT NULL,
  end_date     DATE NOT NULL,
  is_current   BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name),
  UNIQUE (id, branch_id),                         -- composite FK target
  -- hal sannad oo "current" ah branch kasta (helper column, ha taaban)
  current_branch_key INT AS (IF(is_current, branch_id, NULL)) STORED,
  UNIQUE KEY uq_ay_current (current_branch_key),
  CHECK (end_date > start_date),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE terms (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  academic_year_id  INT NOT NULL,
  name              VARCHAR(50) NOT NULL,
  start_date        DATE NOT NULL,
  end_date          DATE NOT NULL,
  is_current        BOOLEAN DEFAULT FALSE,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (academic_year_id, name),
  -- hal term oo "current" ah sannad kasta (helper column, ha taaban)
  current_year_key  INT AS (IF(is_current, academic_year_id, NULL)) STORED,
  UNIQUE KEY uq_term_current (current_year_key),
  CHECK (end_date > start_date),
  FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE levels (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  branch_id   INT NOT NULL,
  name        VARCHAR(100) NOT NULL,
  order_no    INT DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name),
  UNIQUE (id, branch_id),                         -- composite FK target
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE shifts (
  id INT AUTO_INCREMENT PRIMARY KEY, branch_id INT NOT NULL, name VARCHAR(100) NOT NULL,
  start_time TIME NOT NULL, end_time TIME NOT NULL, description VARCHAR(255),
  status ENUM('active','inactive') DEFAULT 'active', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name), CHECK (end_time > start_time),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE classes (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  branch_id         INT NOT NULL,
  level_id          INT NOT NULL,
  academic_year_id  INT NOT NULL,
  name              VARCHAR(100) NOT NULL,
  code              VARCHAR(50),
  section           VARCHAR(20),
  room_id           INT NOT NULL,
  shift_id          INT,
  order_no          INT DEFAULT 0,
  capacity          INT DEFAULT 0,                -- 0 = xad la'aan
  current_count     INT DEFAULT 0,                -- trigger ayaa xisaabiya (PART 4)
  status            ENUM('active','inactive','archived') DEFAULT 'active',
  description       VARCHAR(255),
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (branch_id, academic_year_id, name),
  UNIQUE (id, academic_year_id),                -- composite FK target
  CHECK (capacity >= 0),
  CHECK (current_count >= 0 AND (capacity = 0 OR current_count <= capacity)),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  -- level-ka iyo sannadku waa inay isku branch yihiin class-ka
  FOREIGN KEY (level_id, branch_id)         REFERENCES levels(id, branch_id)         ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id, branch_id) REFERENCES academic_years(id, branch_id) ON DELETE RESTRICT,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT,
  FOREIGN KEY (shift_id) REFERENCES shifts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE subjects (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  branch_id     INT NOT NULL,
  code          VARCHAR(50) NOT NULL,
  name          VARCHAR(150) NOT NULL,
  type          ENUM('theory','practical','both') DEFAULT 'theory',
  credit_hours  DECIMAL(4,2) DEFAULT 0.00 CHECK (credit_hours >= 0),
  status        ENUM('active','inactive') DEFAULT 'active',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (branch_id, code),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 8. ACADEMIC RELATIONS ----------
-- (class_id, academic_year_id) -> classes(id, academic_year_id):
-- ma suurtagelin karto in class-ka 2025 lagu xiro sannadka 2026.

CREATE TABLE class_subjects (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  class_id          INT NOT NULL,
  subject_id        INT NOT NULL,
  academic_year_id  INT NOT NULL,
  UNIQUE (class_id, subject_id, academic_year_id),
  FOREIGN KEY (subject_id)                 REFERENCES subjects(id)                    ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE teacher_classes (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  staff_id          INT NOT NULL,
  class_id          INT NOT NULL,
  subject_id        INT NOT NULL,
  academic_year_id  INT NOT NULL,
  UNIQUE (staff_id, class_id, subject_id, academic_year_id),
  FOREIGN KEY (staff_id)                   REFERENCES staff(id)                       ON DELETE CASCADE,
  FOREIGN KEY (subject_id)                 REFERENCES subjects(id)                    ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE student_enrollments (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  student_id        INT NOT NULL,
  class_id          INT NOT NULL,
  academic_year_id  INT NOT NULL,
  roll_no           VARCHAR(50),
  enrolled_date     DATE,
  status            ENUM('active','promoted','transferred','graduated') DEFAULT 'active',
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (student_id, academic_year_id),
  FOREIGN KEY (student_id)                 REFERENCES students(id)                    ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE class_form_masters (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  class_id          INT NOT NULL,
  staff_id          INT NOT NULL,
  academic_year_id  INT NOT NULL,
  role              ENUM('form_master','assistant_form_master','coordinator') DEFAULT 'form_master',
  assigned_date     DATE,
  status            ENUM('active','inactive') DEFAULT 'active',
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (class_id, staff_id, academic_year_id, role),
  FOREIGN KEY (staff_id)                   REFERENCES staff(id)                       ON DELETE CASCADE,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE class_leaders (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  class_id          INT NOT NULL,
  student_id        INT NOT NULL,
  academic_year_id  INT NOT NULL,
  role              ENUM('class_leader','deputy_leader','secretary','treasurer','other') DEFAULT 'class_leader',
  appointed_date    DATE,
  end_date          DATE,
  status            ENUM('active','inactive','completed') DEFAULT 'active',
  remarks           VARCHAR(255),
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (class_id, student_id, academic_year_id, role),
  CHECK (end_date IS NULL OR appointed_date IS NULL OR end_date >= appointed_date),
  FOREIGN KEY (student_id)                 REFERENCES students(id)                    ON DELETE CASCADE,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 9. SYLLABUS ----------

CREATE TABLE syllabus (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  branch_id         INT NOT NULL,
  subject_id        INT NOT NULL,
  class_id          INT NOT NULL,
  academic_year_id  INT NOT NULL,
  term_id           INT,
  title             VARCHAR(200) NOT NULL,
  description       TEXT,
  file_path         VARCHAR(255),
  created_by        INT,
  status            ENUM('active','inactive') DEFAULT 'active',
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  -- NULLS NOT DISTINCT: term_id NULL = hal mar oo keliya (helper column)
  term_key          INT NOT NULL DEFAULT 0,               -- trigger ayaa buuxiya
  UNIQUE KEY uq_syllabus (subject_id, class_id, academic_year_id, term_key),
  FOREIGN KEY (branch_id)                  REFERENCES branches(id)                    ON DELETE RESTRICT,
  FOREIGN KEY (subject_id)                 REFERENCES subjects(id)                    ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (term_id)                    REFERENCES terms(id)                       ON DELETE SET NULL,
  FOREIGN KEY (created_by)                 REFERENCES users(id)                       ON DELETE SET NULL,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE staff_syllabus (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  staff_id          INT NOT NULL,
  syllabus_id       INT NOT NULL,
  progress_percent  DECIMAL(5,2) DEFAULT 0.00 CHECK (progress_percent BETWEEN 0 AND 100),
  status            ENUM('active','completed','paused') DEFAULT 'active',
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (staff_id, syllabus_id),
  FOREIGN KEY (staff_id)    REFERENCES staff(id)    ON DELETE CASCADE,
  FOREIGN KEY (syllabus_id) REFERENCES syllabus(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE lesson_activities (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  syllabus_id    INT NOT NULL,
  staff_id       INT NOT NULL,
  title          VARCHAR(200) NOT NULL,
  description    TEXT,
  activity_date  DATE,
  max_marks      DECIMAL(6,2) DEFAULT 100.00 CHECK (max_marks > 0),
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (syllabus_id) REFERENCES syllabus(id) ON DELETE RESTRICT,
  FOREIGN KEY (staff_id)    REFERENCES staff(id)    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE activity_results (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  activity_id  INT NOT NULL,
  student_id   INT NOT NULL,
  marks        DECIMAL(6,2) DEFAULT 0.00 CHECK (marks >= 0),
  grade        VARCHAR(10),
  remarks      VARCHAR(255),
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (activity_id, student_id),
  FOREIGN KEY (activity_id) REFERENCES lesson_activities(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id)  REFERENCES students(id)          ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 10. ROOMS & GRADING ----------

CREATE TABLE rooms (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  branch_id   INT NOT NULL,
  name        VARCHAR(100) NOT NULL,
  type        ENUM('classroom','lab','hall','library') DEFAULT 'classroom',
  capacity    INT DEFAULT 0 CHECK (capacity >= 0),
  status      ENUM('available','maintenance','inactive') DEFAULT 'available',
  notes       VARCHAR(255),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE grading_scales (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  branch_id     INT NOT NULL,
  name          VARCHAR(100) NOT NULL DEFAULT 'Standard',
  grade         VARCHAR(10) NOT NULL,
  min_percent   DECIMAL(5,2) NOT NULL,
  max_percent   DECIMAL(5,2) NOT NULL,
  points        DECIMAL(4,2) DEFAULT 0.00 CHECK (points >= 0),
  remarks       VARCHAR(100),
  is_pass       BOOLEAN DEFAULT TRUE,
  order_no      INT DEFAULT 0,
  status        ENUM('active','inactive') DEFAULT 'active',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name, grade),
  CHECK (min_percent >= 0 AND max_percent <= 100 AND min_percent <= max_percent),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 11. EXAMS ----------

CREATE TABLE exams (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  branch_id         INT NOT NULL,
  academic_year_id  INT NOT NULL,
  term_id           INT,
  name              VARCHAR(150) NOT NULL,
  type              ENUM('midterm','final','quiz','monthly','mock') DEFAULT 'midterm',
  start_date        DATE NOT NULL,
  end_date          DATE NOT NULL,
  status            ENUM('scheduled','ongoing','completed','cancelled') DEFAULT 'scheduled',
  description       TEXT,
  created_by        INT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (id, academic_year_id),                -- composite FK target
  CHECK (end_date >= start_date),
  FOREIGN KEY (branch_id)        REFERENCES branches(id)       ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
  FOREIGN KEY (term_id)          REFERENCES terms(id)          ON DELETE SET NULL,
  FOREIGN KEY (created_by)       REFERENCES users(id)          ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE exam_settings (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  exam_id           INT NOT NULL UNIQUE,
  max_mark          DECIMAL(6,2) DEFAULT 100.00,
  pass_mark         DECIMAL(6,2) DEFAULT 50.00,
  weight_percent    DECIMAL(5,2) DEFAULT 100.00,
  grading_scale_id  INT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (max_mark > 0 AND pass_mark >= 0 AND pass_mark <= max_mark),
  CHECK (weight_percent BETWEEN 0 AND 100),
  FOREIGN KEY (exam_id)          REFERENCES exams(id)          ON DELETE CASCADE,
  FOREIGN KEY (grading_scale_id) REFERENCES grading_scales(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Room / class clash waxaa ilaaliya triggers (PART 4) — MySQL ma laha EXCLUDE.
CREATE TABLE exam_schedules (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  exam_id           INT NOT NULL,
  class_id          INT NOT NULL,
  subject_id        INT NOT NULL,
  exam_date         DATE NOT NULL,
  start_time        TIME NOT NULL,
  end_time          TIME NOT NULL,
  status            ENUM('scheduled','ongoing','completed','cancelled') DEFAULT 'scheduled',
  notes             VARCHAR(255),
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  -- hal maaddo hal mar oo keliya ayaa la qoraa imtixaan kasta
  UNIQUE (exam_id, class_id, subject_id),
  CHECK (end_time > start_time),
  FOREIGN KEY (exam_id)    REFERENCES exams(id)    ON DELETE CASCADE,
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE exam_seating (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  exam_id           INT NOT NULL,
  student_id        INT NOT NULL,
  class_id          INT,
  room_id           INT NOT NULL,
  seat_no           SMALLINT NOT NULL,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (exam_id, student_id),
  UNIQUE (exam_id, room_id, seat_no),
  FOREIGN KEY (exam_id)    REFERENCES exams(id)    ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE SET NULL,
  FOREIGN KEY (room_id)    REFERENCES rooms(id)    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE exam_attendance (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  exam_schedule_id  INT NOT NULL,
  student_id        INT NOT NULL,
  status            ENUM('present','absent','late','excused') NOT NULL DEFAULT 'present',
  remarks           VARCHAR(255),
  recorded_by       INT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (exam_schedule_id, student_id),
  FOREIGN KEY (exam_schedule_id) REFERENCES exam_schedules(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id)       REFERENCES students(id)       ON DELETE CASCADE,
  FOREIGN KEY (recorded_by)      REFERENCES users(id)          ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 12. TIMETABLE ----------

CREATE TABLE periods (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  name VARCHAR(50) NOT NULL,
  period_no INT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  type ENUM('lesson','break') DEFAULT 'lesson',
  status ENUM('active','inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (branch_id, period_no), UNIQUE (branch_id, name), CHECK (end_time > start_time),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE timetable (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  branch_id         INT NOT NULL,
  academic_year_id  INT NOT NULL,
  term_id           INT,
  class_id          INT NOT NULL,
  subject_id        INT NOT NULL,
  staff_id          INT NOT NULL,
  room_id           INT,
  day_of_week       ENUM('saturday','sunday','monday','tuesday','wednesday','thursday','friday') NOT NULL,
  period_no         INT NOT NULL CHECK (period_no > 0),
  start_time        TIME NOT NULL,
  end_time          TIME NOT NULL,
  status            ENUM('active','inactive') DEFAULT 'active',
  notes             VARCHAR(255),
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CHECK (end_time > start_time),
  -- term_id waa ku jiraa: term kasta timetable gaar ah ayuu yeelan karaa.
  -- "active" oo keliya ayaa la ilaaliyaa (IF(...) -> NULL marka inactive).
  -- helper columns (ha taaban — trigger ayaa buuxiya, PART 4.11)
  term_key          INT NOT NULL DEFAULT 0,
  active_staff_key  INT NULL,
  active_class_key  INT NULL,
  active_room_key   INT NULL,
  UNIQUE KEY uq_tt_staff (active_staff_key, day_of_week, period_no, academic_year_id, term_key),
  UNIQUE KEY uq_tt_class (active_class_key, day_of_week, period_no, academic_year_id, term_key),
  UNIQUE KEY uq_tt_room  (active_room_key,  day_of_week, period_no, academic_year_id, term_key),
  FOREIGN KEY (branch_id)                  REFERENCES branches(id)                    ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (term_id)                    REFERENCES terms(id)                       ON DELETE SET NULL,
  FOREIGN KEY (subject_id)                 REFERENCES subjects(id)                    ON DELETE RESTRICT,
  FOREIGN KEY (staff_id)                   REFERENCES staff(id)                       ON DELETE RESTRICT,
  FOREIGN KEY (room_id)                    REFERENCES rooms(id)                       ON DELETE SET NULL,
  FOREIGN KEY (branch_id, period_no)       REFERENCES periods(branch_id, period_no)   ON DELETE RESTRICT,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 13. ATTENDANCE ----------

CREATE TABLE student_attendance (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  student_id        INT NOT NULL,
  class_id          INT NOT NULL,
  subject_id        INT,
  staff_id          INT,
  academic_year_id  INT NOT NULL,
  term_id           INT,
  attendance_date   DATE NOT NULL,
  period_no         INT NOT NULL CHECK (period_no >= 0),   -- 0 = maalinle (daily)
  status            ENUM('present','absent','late','excused') NOT NULL,
  remarks           VARCHAR(255),
  recorded_by       INT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (student_id, attendance_date, period_no),
  FOREIGN KEY (student_id)                 REFERENCES students(id)                    ON DELETE CASCADE,
  FOREIGN KEY (subject_id)                 REFERENCES subjects(id)                    ON DELETE SET NULL,
  FOREIGN KEY (staff_id)                   REFERENCES staff(id)                       ON DELETE SET NULL,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (term_id)                    REFERENCES terms(id)                       ON DELETE SET NULL,
  FOREIGN KEY (recorded_by)                REFERENCES users(id)                       ON DELETE SET NULL,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE staff_schedules (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  staff_id        INT NOT NULL,
  day_of_week     ENUM('saturday','sunday','monday','tuesday','wednesday','thursday','friday') NOT NULL,
  check_in_time   TIME NOT NULL,
  check_out_time  TIME NOT NULL,
  break_start     TIME,
  break_end       TIME,
  effective_from  DATE NOT NULL,
  effective_to    DATE,
  status          ENUM('active','inactive') DEFAULT 'active',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (staff_id, day_of_week, effective_from),
  CHECK (check_out_time > check_in_time),
  CHECK (break_start IS NULL OR break_end IS NULL OR break_end > break_start),
  CHECK (effective_to IS NULL OR effective_to >= effective_from),
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE staff_attendance (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  staff_id          INT NOT NULL,
  branch_id         INT NOT NULL,
  attendance_date   DATE NOT NULL,
  check_in          TIME,
  check_out         TIME,
  status            ENUM('present','absent','late','half_day','leave') NOT NULL,
  late_minutes      INT DEFAULT 0 CHECK (late_minutes >= 0),
  remarks           VARCHAR(255),
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (staff_id, attendance_date),
  CHECK (check_in IS NULL OR check_out IS NULL OR check_out >= check_in),
  FOREIGN KEY (staff_id)  REFERENCES staff(id)    ON DELETE CASCADE,
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE staff_leaves (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  staff_id     INT NOT NULL,
  leave_type   ENUM('sick','annual','maternity','unpaid','other') NOT NULL,
  start_date   DATE NOT NULL,
  end_date     DATE NOT NULL,
  reason       TEXT,
  status       ENUM('pending','approved','rejected','cancelled') DEFAULT 'pending',
  approved_by  INT,
  approved_at  TIMESTAMP NULL,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date >= start_date),
  FOREIGN KEY (staff_id)    REFERENCES staff(id) ON DELETE CASCADE,
  FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 14. RESULTS / REPORT / CERTIFICATES ----------

CREATE TABLE results (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  exam_id           INT NOT NULL,
  student_id        INT NOT NULL,
  class_id          INT NOT NULL,
  subject_id        INT NOT NULL,
  academic_year_id  INT NOT NULL,
  term_id           INT,
  marks_obtained    DECIMAL(6,2) DEFAULT 0.00,
  max_marks         DECIMAL(6,2) DEFAULT 100.00,
  percentage        DECIMAL(5,2) AS (
                      CASE WHEN max_marks > 0 THEN ROUND(marks_obtained * 100 / max_marks, 2) ELSE 0 END
                    ) STORED,
  grade             VARCHAR(10),
  points            DECIMAL(4,2) DEFAULT 0.00,
  is_pass           BOOLEAN DEFAULT TRUE,
  remarks           VARCHAR(255),
  entered_by        INT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (exam_id, student_id, subject_id),
  CHECK (max_marks > 0 AND marks_obtained >= 0 AND marks_obtained <= max_marks),
  FOREIGN KEY (student_id)       REFERENCES students(id)       ON DELETE RESTRICT,
  FOREIGN KEY (subject_id)       REFERENCES subjects(id)       ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
  FOREIGN KEY (term_id)          REFERENCES terms(id)          ON DELETE SET NULL,
  FOREIGN KEY (entered_by)       REFERENCES users(id)          ON DELETE SET NULL,
  -- imtixaanka iyo fasalku waa inay ka mid yihiin isla sannadka
  FOREIGN KEY (exam_id,  academic_year_id) REFERENCES exams(id,   academic_year_id) ON DELETE RESTRICT,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE report_cards (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  student_id        INT NOT NULL,
  class_id          INT NOT NULL,
  academic_year_id  INT NOT NULL,
  term_id           INT,
  total_marks       DECIMAL(8,2) DEFAULT 0.00,
  total_max         DECIMAL(8,2) DEFAULT 0.00,
  average_percent   DECIMAL(5,2) DEFAULT 0.00 CHECK (average_percent BETWEEN 0 AND 100),
  total_points      DECIMAL(6,2) DEFAULT 0.00,
  gpa               DECIMAL(4,2) DEFAULT 0.00,
  overall_grade     VARCHAR(10),
  rank_in_class     INT CHECK (rank_in_class > 0),
  total_students    INT,
  teacher_remarks   TEXT,
  principal_remarks TEXT,
  status            ENUM('draft','published') DEFAULT 'draft',
  published_at      TIMESTAMP NULL,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- term_id NULL = report card-ka sannadka oo dhan; hal mar oo keliya
  term_key          INT AS (IFNULL(term_id, 0)) STORED,     -- helper column
  UNIQUE KEY uq_report_card (student_id, academic_year_id, term_key),
  CHECK (total_marks <= total_max),
  FOREIGN KEY (student_id)                 REFERENCES students(id)                    ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id)           REFERENCES academic_years(id)              ON DELETE RESTRICT,
  FOREIGN KEY (term_id)                    REFERENCES terms(id)                       ON DELETE RESTRICT,
  FOREIGN KEY (class_id, academic_year_id) REFERENCES classes(id, academic_year_id)   ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE certificates (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  certificate_no    VARCHAR(80) NOT NULL UNIQUE,
  student_id        INT NOT NULL,
  branch_id         INT NOT NULL,
  type              ENUM('graduation','transcript','completion','transfer','character') NOT NULL,
  title             VARCHAR(200) NOT NULL,
  academic_year_id  INT,
  class_id          INT,
  issue_date        DATE NOT NULL,
  gpa               DECIMAL(4,2),
  division          VARCHAR(50),
  remarks           TEXT,
  file_path         VARCHAR(255),
  issued_by         INT,
  status            ENUM('issued','revoked','draft') DEFAULT 'issued',
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id)       REFERENCES students(id)       ON DELETE RESTRICT,
  FOREIGN KEY (branch_id)        REFERENCES branches(id)       ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
  FOREIGN KEY (class_id)         REFERENCES classes(id)        ON DELETE RESTRICT,
  FOREIGN KEY (issued_by)        REFERENCES users(id)          ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 15. TRANSFERS ----------

CREATE TABLE transfers (
  id                    INT AUTO_INCREMENT PRIMARY KEY,
  transfer_type         ENUM('academic','class','branch') NOT NULL,
  student_id            INT NOT NULL,
  from_branch_id        INT,
  to_branch_id          INT,
  from_class_id         INT,
  to_class_id           INT,
  from_academic_year_id INT,
  to_academic_year_id   INT,
  transfer_date         DATE NOT NULL,
  reason                TEXT,
  approved_by           INT,
  status                ENUM('pending','approved','rejected') DEFAULT 'pending',
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (
    (transfer_type = 'branch'   AND from_branch_id IS NOT NULL AND to_branch_id IS NOT NULL AND from_branch_id <> to_branch_id) OR
    (transfer_type = 'class'    AND from_class_id  IS NOT NULL AND to_class_id  IS NOT NULL AND from_class_id  <> to_class_id)  OR
    (transfer_type = 'academic' AND from_academic_year_id IS NOT NULL AND to_academic_year_id IS NOT NULL
                                AND from_academic_year_id <> to_academic_year_id)
  ),
  FOREIGN KEY (student_id)            REFERENCES students(id)       ON DELETE RESTRICT,
  FOREIGN KEY (from_branch_id)        REFERENCES branches(id)       ON DELETE RESTRICT,
  FOREIGN KEY (to_branch_id)          REFERENCES branches(id)       ON DELETE RESTRICT,
  FOREIGN KEY (from_class_id)         REFERENCES classes(id)        ON DELETE RESTRICT,
  FOREIGN KEY (to_class_id)           REFERENCES classes(id)        ON DELETE RESTRICT,
  FOREIGN KEY (from_academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
  FOREIGN KEY (to_academic_year_id)   REFERENCES academic_years(id) ON DELETE RESTRICT,
  FOREIGN KEY (approved_by)           REFERENCES users(id)          ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 16. FINANCE ----------
-- Xeer: xogta lacagta lama tirtiro (RESTRICT). Qalad -> status = 'cancelled'.

CREATE TABLE accounts (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  branch_id        INT NOT NULL,
  account_name     VARCHAR(150) NOT NULL,
  account_type     ENUM('cash','bank','mobile') DEFAULT 'cash',
  account_no       VARCHAR(100),
  opening_balance  DECIMAL(12,2) DEFAULT 0.00,
  current_balance  DECIMAL(12,2) DEFAULT 0.00,    -- trigger ayaa xisaabiya (PART 4)
  status           ENUM('active','inactive') DEFAULT 'active',
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (branch_id, account_name),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE account_transfers (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  from_account_id   INT NOT NULL,
  to_account_id     INT NOT NULL,
  amount            DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  transfer_date     DATE NOT NULL,
  reference_no      VARCHAR(100),
  remarks           VARCHAR(255),
  created_by        INT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (from_account_id <> to_account_id),
  FOREIGN KEY (from_account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
  FOREIGN KEY (to_account_id)   REFERENCES accounts(id) ON DELETE RESTRICT,
  FOREIGN KEY (created_by)      REFERENCES users(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE fee_types (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  branch_id    INT NOT NULL,
  name         VARCHAR(150) NOT NULL,
  applies_to   ENUM('class','exam','graduation','single','monthly','other') DEFAULT 'class',
  description  VARCHAR(255),
  is_active    BOOLEAN DEFAULT TRUE,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE fee_structures (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  fee_type_id       INT NOT NULL,
  class_id          INT,
  exam_id           INT,
  academic_year_id  INT NOT NULL,
  amount            DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (amount >= 0),
  due_date          DATE,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  -- class_id NULL = dhammaan fasallada; exam_id NULL = fee aan imtixaan ahayn
  class_key         INT AS (IFNULL(class_id, 0)) STORED,    -- helper column
  exam_key          INT AS (IFNULL(exam_id, 0)) STORED,     -- helper column
  UNIQUE KEY uq_fee_structure (fee_type_id, class_key, exam_key, academic_year_id),
  FOREIGN KEY (fee_type_id)      REFERENCES fee_types(id)      ON DELETE RESTRICT,
  FOREIGN KEY (class_id)         REFERENCES classes(id)        ON DELETE RESTRICT,
  FOREIGN KEY (exam_id)          REFERENCES exams(id)          ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE charges (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  charge_no         VARCHAR(50) NOT NULL UNIQUE,
  student_id        INT NOT NULL,
  branch_id         INT NOT NULL,
  fee_type_id       INT,
  academic_year_id  INT NOT NULL,
  term_id           INT,
  amount            DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  discount          DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  fine              DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_amount      DECIMAL(12,2) AS (amount - discount + fine) STORED,
  paid_amount       DECIMAL(12,2) NOT NULL DEFAULT 0.00,   -- trigger ayaa xisaabiya (receipts)
  balance           DECIMAL(12,2) AS (amount - discount + fine - paid_amount) STORED,
  issue_date        DATE NOT NULL,
  due_date          DATE,
  status            ENUM('unpaid','partial','paid','overdue','cancelled') DEFAULT 'unpaid',  -- trigger
  notes             TEXT,
  created_by        INT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (id, student_id, branch_id),           -- composite FK target (receipts)
  CHECK (amount >= 0 AND discount >= 0 AND fine >= 0),
  CHECK (discount <= amount + fine),
  CHECK (paid_amount >= 0 AND paid_amount <= amount - discount + fine),   -- overpayment = error
  CHECK (due_date IS NULL OR due_date >= issue_date),
  FOREIGN KEY (student_id)       REFERENCES students(id)       ON DELETE RESTRICT,
  FOREIGN KEY (branch_id)        REFERENCES branches(id)       ON DELETE RESTRICT,
  FOREIGN KEY (fee_type_id)      REFERENCES fee_types(id)      ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
  FOREIGN KEY (term_id)          REFERENCES terms(id)          ON DELETE RESTRICT,
  FOREIGN KEY (created_by)       REFERENCES users(id)          ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE charge_items (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  charge_id     INT NOT NULL,
  description   VARCHAR(255),
  amount        DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (amount >= 0),
  FOREIGN KEY (charge_id) REFERENCES charges(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE receipts (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  receipt_no      VARCHAR(50) NOT NULL UNIQUE,
  charge_id       INT NOT NULL,
  student_id      INT NOT NULL,
  branch_id       INT NOT NULL,
  account_id      INT NOT NULL,                   -- lacagta xagee la dhigay
  amount_paid     DECIMAL(12,2) NOT NULL CHECK (amount_paid > 0),
  payment_date    DATE NOT NULL,
  method          ENUM('cash','bank','card','mobile','cheque') DEFAULT 'cash',
  transaction_id  VARCHAR(100),
  remarks         VARCHAR(255),
  received_by     INT,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id)  REFERENCES students(id) ON DELETE RESTRICT,
  FOREIGN KEY (branch_id)   REFERENCES branches(id) ON DELETE RESTRICT,
  FOREIGN KEY (account_id)  REFERENCES accounts(id) ON DELETE RESTRICT,
  FOREIGN KEY (received_by) REFERENCES users(id)    ON DELETE SET NULL,
  -- receipt-ku waa inuu yahay isla ardayga iyo isla branch-ka charge-ka
  FOREIGN KEY (charge_id, student_id, branch_id)
    REFERENCES charges(id, student_id, branch_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE other_income (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  branch_id     INT NOT NULL,
  account_id    INT,
  source        VARCHAR(150) NOT NULL,
  amount        DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  income_date   DATE NOT NULL,
  reference_no  VARCHAR(100),
  description   TEXT,
  created_by    INT,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id)  REFERENCES branches(id) ON DELETE RESTRICT,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
  FOREIGN KEY (created_by) REFERENCES users(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE expense_categories (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  branch_id    INT NOT NULL,
  name         VARCHAR(150) NOT NULL,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE expenses (
  id                    INT AUTO_INCREMENT PRIMARY KEY,
  branch_id             INT NOT NULL,
  account_id            INT,
  expense_category_id   INT,
  title                 VARCHAR(255) NOT NULL,
  amount                DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  expense_date          DATE NOT NULL,
  payment_method        ENUM('cash','bank','card','mobile','cheque') DEFAULT 'cash',
  reference_no          VARCHAR(100),
  description           TEXT,
  created_by            INT,
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id)           REFERENCES branches(id)           ON DELETE RESTRICT,
  FOREIGN KEY (account_id)          REFERENCES accounts(id)           ON DELETE RESTRICT,
  FOREIGN KEY (expense_category_id) REFERENCES expense_categories(id) ON DELETE RESTRICT,
  FOREIGN KEY (created_by)          REFERENCES users(id)              ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- allowances / deductions waxaa laga xisaabiyaa payroll_items (trigger).
CREATE TABLE payroll (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  branch_id     INT NOT NULL,
  staff_id      INT NOT NULL,
  month         SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  year          SMALLINT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  basic_salary  DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (basic_salary >= 0),
  allowances    DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (allowances >= 0),
  deductions    DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (deductions >= 0),
  net_salary    DECIMAL(12,2) AS (basic_salary + allowances - deductions) STORED,
  payment_date  DATE,
  account_id    INT,
  status        ENUM('pending','paid','cancelled') DEFAULT 'pending',
  remarks       VARCHAR(255),
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (staff_id, month, year),
  CHECK (deductions <= basic_salary + allowances),
  CHECK (status <> 'paid' OR (account_id IS NOT NULL AND payment_date IS NOT NULL)),
  FOREIGN KEY (branch_id)  REFERENCES branches(id) ON DELETE RESTRICT,
  FOREIGN KEY (staff_id)   REFERENCES staff(id)    ON DELETE RESTRICT,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE payroll_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  payroll_id  INT NOT NULL,
  item_type   ENUM('allowance','deduction') NOT NULL,
  name        VARCHAR(150) NOT NULL,
  amount      DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (amount >= 0),
  FOREIGN KEY (payroll_id) REFERENCES payroll(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- 17. SYSTEM ----------

CREATE TABLE settings (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  branch_id    INT,                               -- NULL = global
  `key`        VARCHAR(100) NOT NULL,
  value        TEXT,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  branch_key   INT NOT NULL DEFAULT 0,                       -- helper column (trigger)
  UNIQUE KEY uq_settings (branch_key, `key`),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE notifications (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  title       VARCHAR(255) NOT NULL,
  message     TEXT,
  type        VARCHAR(50),
  is_read     BOOLEAN DEFAULT FALSE,
  read_at     TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE audit_logs (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT,
  branch_id   INT,
  action      VARCHAR(100) NOT NULL,
  table_name  VARCHAR(100),
  record_id   VARCHAR(100),
  old_values  JSON,
  new_values  JSON,
  ip_address  VARCHAR(45),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)   REFERENCES users(id)    ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE message_logs (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  branch_id   INT,
  user_id     INT,                                -- cidda loo diray (haddii user yahay)
  recipient   VARCHAR(150),
  type        ENUM('sms','email','push') NOT NULL,
  subject     VARCHAR(255),
  message     TEXT,
  status      ENUM('sent','failed','pending') DEFAULT 'pending',
  sent_at     TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id)   REFERENCES users(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =========================================================
-- PART 2: CIRCULAR FK
-- =========================================================

ALTER TABLE branches
  ADD CONSTRAINT fk_branch_manager FOREIGN KEY (manager_staff_id) REFERENCES staff(id) ON DELETE SET NULL;

-- =========================================================
-- PART 3: INDEXES
-- (UNIQUE / PRIMARY KEY horey ayay index u samaysteen.
--  MySQL wuxuu si toos ah index ugu sameeyaa FK kasta oo aan index lahayn.)
-- =========================================================

-- Branches
CREATE INDEX idx_branches_status           ON branches(status);

-- Auth
CREATE INDEX idx_users_status              ON users(status);

-- Responsibles
CREATE INDEX idx_responsibles_state        ON responsibles(state);
CREATE INDEX idx_responsibles_phone        ON responsibles(phone1);

-- Staff
CREATE INDEX idx_staff_type                ON staff(staff_type);
CREATE INDEX idx_staff_status              ON staff(status);
CREATE INDEX idx_staff_name                ON staff(last_name, first_name);

-- Buses
CREATE INDEX idx_buses_status              ON buses(status);

-- Students
CREATE INDEX idx_students_status           ON students(status);
CREATE INDEX idx_students_name             ON students(last_name, first_name);

-- Academic
CREATE INDEX idx_classes_status            ON classes(status);
CREATE INDEX idx_subjects_status           ON subjects(status);
CREATE INDEX idx_en_status                 ON student_enrollments(status);

-- Grading
CREATE INDEX idx_gs_branch_name            ON grading_scales(branch_id, name, min_percent);

-- Exams
CREATE INDEX idx_exams_status              ON exams(status);
CREATE INDEX idx_esch_date                 ON exam_schedules(exam_date);
CREATE INDEX idx_esch_class_date           ON exam_schedules(class_id, exam_date);

-- Attendance
CREATE INDEX idx_satt_class_date           ON student_attendance(class_id, attendance_date);
CREATE INDEX idx_satt_date                 ON student_attendance(attendance_date);
CREATE INDEX idx_satt_status               ON student_attendance(status);
CREATE INDEX idx_sat_branch_date           ON staff_attendance(branch_id, attendance_date);
CREATE INDEX idx_sl_status                 ON staff_leaves(status);

-- Results & Report
CREATE INDEX idx_cert_type                 ON certificates(type);

-- Transfers
CREATE INDEX idx_tr_type                   ON transfers(transfer_type);
CREATE INDEX idx_tr_status                 ON transfers(status);

-- Finance
CREATE INDEX idx_ch_student_status         ON charges(student_id, status);
CREATE INDEX idx_ch_status                 ON charges(status);
CREATE INDEX idx_ch_due                    ON charges(due_date);
CREATE INDEX idx_rcp_date                  ON receipts(payment_date);
CREATE INDEX idx_exp_date                  ON expenses(expense_date);
CREATE INDEX idx_pr_status                 ON payroll(status);
CREATE INDEX idx_pr_year_month             ON payroll(year, month);

-- System
CREATE INDEX idx_notif_unread              ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX idx_audit_table_record        ON audit_logs(table_name, record_id);
CREATE INDEX idx_audit_created             ON audit_logs(created_at);
CREATE INDEX idx_msg_status                ON message_logs(status);

-- =========================================================
-- ---------- APP WORKFLOW TABLES ----------
CREATE TABLE expense_payments (
  id INT AUTO_INCREMENT PRIMARY KEY, branch_id INT NOT NULL, payment_no VARCHAR(50) NOT NULL UNIQUE,
  expense_id INT NOT NULL, payee VARCHAR(150) NOT NULL, amount DECIMAL(12,2) NOT NULL,
  payment_date DATE NOT NULL, method VARCHAR(30), account_id INT, reference_no VARCHAR(100),
  status ENUM('paid','pending','cancelled') DEFAULT 'paid', created_by INT, updated_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CHECK (amount > 0), FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE RESTRICT,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE discount_schemes (
  id INT AUTO_INCREMENT PRIMARY KEY, branch_id INT NOT NULL, code VARCHAR(50), name VARCHAR(150) NOT NULL,
  type ENUM('percentage_discount','fixed_discount','full_scholarship','partial_scholarship','sibling_discount','staff_child_discount') NOT NULL,
  mode ENUM('percentage','fixed') DEFAULT 'percentage', value DECIMAL(12,2) DEFAULT 0,
  applies_to JSON, status ENUM('active','inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name), CHECK (value >= 0), CHECK (mode <> 'percentage' OR value <= 100),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE student_discounts (
  id INT AUTO_INCREMENT PRIMARY KEY, student_id INT NOT NULL, discount_scheme_id INT NOT NULL,
  mode ENUM('percentage','fixed') NOT NULL, value DECIMAL(12,2) NOT NULL, applies_to JSON,
  start_date DATE NOT NULL, end_date DATE, linked_staff_id INT, note VARCHAR(255),
  status ENUM('active','ended') DEFAULT 'active', assigned_by INT, ended_by INT, ended_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CHECK (end_date IS NULL OR end_date >= start_date),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
  FOREIGN KEY (discount_scheme_id) REFERENCES discount_schemes(id) ON DELETE RESTRICT,
  FOREIGN KEY (linked_staff_id) REFERENCES staff(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (ended_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE tax_rules (
  id INT AUTO_INCREMENT PRIMARY KEY, branch_id INT NOT NULL, name VARCHAR(150) NOT NULL,
  rate DECIMAL(5,2) NOT NULL, mode ENUM('exclusive','inclusive') DEFAULT 'exclusive', applies_to JSON,
  status ENUM('active','inactive') DEFAULT 'active', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (branch_id, name), CHECK (rate BETWEEN 0 AND 100),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE notices (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  branch_id   INT NOT NULL,
  title       VARCHAR(255) NOT NULL,
  audience    VARCHAR(100),
  notice_date DATE NOT NULL,
  body        LONGTEXT NOT NULL,
  conclusion  TEXT,
  signatory   VARCHAR(150),
  status      ENUM('draft','published','archived') DEFAULT 'draft',
  created_by  INT,
  updated_by  INT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id)  REFERENCES branches(id) ON DELETE RESTRICT,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PART 4: BUSINESS LOGIC (procedures + triggers)
-- =========================================================

DELIMITER $$

-- ---------- 4.1 charges.status (si toos ah) ----------
-- 'cancelled' gacanta ayaa la dhigaa; inta kale trigger ayaa go'aamiya.
CREATE TRIGGER trg_charges_status_ins
BEFORE INSERT ON charges
FOR EACH ROW
BEGIN
  DECLARE v_total DECIMAL(12,2);
  SET v_total = NEW.amount - NEW.discount + NEW.fine;
  IF NEW.status = 'cancelled' THEN
    IF NEW.paid_amount > 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Charge-kan lacag ayaa laga bixiyay — lama cancel garayn karo';
    END IF;
  ELSEIF NEW.paid_amount >= v_total THEN SET NEW.status = 'paid';
  ELSEIF NEW.paid_amount > 0        THEN SET NEW.status = 'partial';
  ELSEIF NEW.due_date IS NOT NULL AND NEW.due_date < CURRENT_DATE THEN SET NEW.status = 'overdue';
  ELSE SET NEW.status = 'unpaid';
  END IF;
END$$

CREATE TRIGGER trg_charges_status_upd
BEFORE UPDATE ON charges
FOR EACH ROW
BEGIN
  DECLARE v_total DECIMAL(12,2);
  SET v_total = NEW.amount - NEW.discount + NEW.fine;
  IF NEW.status = 'cancelled' THEN
    IF NEW.paid_amount > 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Charge-kan lacag ayaa laga bixiyay — lama cancel garayn karo (marka hore receipts-ka saxo)';
    END IF;
  ELSEIF NEW.paid_amount >= v_total THEN SET NEW.status = 'paid';
  ELSEIF NEW.paid_amount > 0        THEN SET NEW.status = 'partial';
  ELSEIF NEW.due_date IS NOT NULL AND NEW.due_date < CURRENT_DATE THEN SET NEW.status = 'overdue';
  ELSE SET NEW.status = 'unpaid';
  END IF;
END$$

-- Maalin kasta ku orod (MySQL EVENT ama app scheduler):  CALL mark_overdue_charges();
CREATE PROCEDURE mark_overdue_charges()
BEGIN
  UPDATE charges SET status = status          -- trigger-ka ayaa dib u xisaabinaya
  WHERE status = 'unpaid' AND due_date < CURRENT_DATE;
  SELECT ROW_COUNT() AS updated_rows;
END$$

-- ---------- 4.2 charges.paid_amount <- receipts ----------
CREATE PROCEDURE recalc_charge(IN p_charge_id INT)
BEGIN
  UPDATE charges
  SET paid_amount = COALESCE((SELECT SUM(amount_paid) FROM receipts WHERE charge_id = p_charge_id), 0)
  WHERE id = p_charge_id;
END$$

-- ---------- 4.3 accounts.current_balance ----------
-- balance = opening + receipts + other_income + transfers_in
--         - expenses - payroll(paid) - transfers_out
CREATE PROCEDURE recalc_account(IN p_account_id INT)
BEGIN
  IF p_account_id IS NOT NULL THEN
    UPDATE accounts a
    SET a.current_balance = a.opening_balance
      + COALESCE((SELECT SUM(amount_paid) FROM receipts          WHERE account_id      = p_account_id), 0)
      + COALESCE((SELECT SUM(amount)      FROM other_income      WHERE account_id      = p_account_id), 0)
      + COALESCE((SELECT SUM(amount)      FROM account_transfers WHERE to_account_id   = p_account_id), 0)
      - COALESCE((SELECT SUM(amount)      FROM account_transfers WHERE from_account_id = p_account_id), 0)
      - COALESCE((SELECT SUM(amount)      FROM expenses          WHERE account_id      = p_account_id), 0)
      - COALESCE((SELECT SUM(net_salary)  FROM payroll           WHERE account_id      = p_account_id AND status = 'paid'), 0)
    WHERE a.id = p_account_id;
  END IF;
END$$

-- accounts: marka la abuuro ama opening_balance la beddelo
CREATE TRIGGER trg_accounts_ins
BEFORE INSERT ON accounts
FOR EACH ROW
BEGIN
  SET NEW.current_balance = NEW.opening_balance;
END$$

-- (MySQL ma oggola in trigger uu UPDATE ku sameeyo table-kiisa,
--  sidaa darteed farqiga opening_balance ayaa toos loogu daraa.)
CREATE TRIGGER trg_accounts_opening_upd
BEFORE UPDATE ON accounts
FOR EACH ROW
BEGIN
  IF NOT (OLD.opening_balance <=> NEW.opening_balance) THEN
    SET NEW.current_balance = OLD.current_balance - OLD.opening_balance + NEW.opening_balance;
  END IF;
END$$

-- ---------- 4.4 receipts -> charges + accounts ----------
CREATE TRIGGER trg_receipts_bi
BEFORE INSERT ON receipts
FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM charges WHERE id = NEW.charge_id AND status = 'cancelled') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Charge-kan waa cancelled — receipt laguma gelin karo';
  END IF;
END$$

CREATE TRIGGER trg_receipts_bu
BEFORE UPDATE ON receipts
FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM charges WHERE id = NEW.charge_id AND status = 'cancelled') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Charge-kan waa cancelled — receipt laguma gelin karo';
  END IF;
END$$

CREATE TRIGGER trg_receipts_ai
AFTER INSERT ON receipts
FOR EACH ROW
BEGIN
  CALL recalc_charge(NEW.charge_id);
  CALL recalc_account(NEW.account_id);
END$$

CREATE TRIGGER trg_receipts_au
AFTER UPDATE ON receipts
FOR EACH ROW
BEGIN
  CALL recalc_charge(NEW.charge_id);
  CALL recalc_account(NEW.account_id);
  IF OLD.charge_id <> NEW.charge_id THEN CALL recalc_charge(OLD.charge_id); END IF;
  IF OLD.account_id <> NEW.account_id THEN CALL recalc_account(OLD.account_id); END IF;
END$$

CREATE TRIGGER trg_receipts_ad
AFTER DELETE ON receipts
FOR EACH ROW
BEGIN
  CALL recalc_charge(OLD.charge_id);
  CALL recalc_account(OLD.account_id);
END$$

-- ---------- 4.5 other_income / expenses / payroll -> accounts ----------
CREATE TRIGGER trg_other_income_ai AFTER INSERT ON other_income FOR EACH ROW
BEGIN
  CALL recalc_account(NEW.account_id);
END$$
CREATE TRIGGER trg_other_income_au AFTER UPDATE ON other_income FOR EACH ROW
BEGIN
  CALL recalc_account(NEW.account_id);
  IF NOT (OLD.account_id <=> NEW.account_id) THEN CALL recalc_account(OLD.account_id); END IF;
END$$
CREATE TRIGGER trg_other_income_ad AFTER DELETE ON other_income FOR EACH ROW
BEGIN
  CALL recalc_account(OLD.account_id);
END$$

CREATE TRIGGER trg_expenses_ai AFTER INSERT ON expenses FOR EACH ROW
BEGIN
  CALL recalc_account(NEW.account_id);
END$$
CREATE TRIGGER trg_expenses_au AFTER UPDATE ON expenses FOR EACH ROW
BEGIN
  CALL recalc_account(NEW.account_id);
  IF NOT (OLD.account_id <=> NEW.account_id) THEN CALL recalc_account(OLD.account_id); END IF;
END$$
CREATE TRIGGER trg_expenses_ad AFTER DELETE ON expenses FOR EACH ROW
BEGIN
  CALL recalc_account(OLD.account_id);
END$$

CREATE TRIGGER trg_payroll_ai AFTER INSERT ON payroll FOR EACH ROW
BEGIN
  CALL recalc_account(NEW.account_id);
END$$
CREATE TRIGGER trg_payroll_au AFTER UPDATE ON payroll FOR EACH ROW
BEGIN
  CALL recalc_account(NEW.account_id);
  IF NOT (OLD.account_id <=> NEW.account_id) THEN CALL recalc_account(OLD.account_id); END IF;
END$$
CREATE TRIGGER trg_payroll_ad AFTER DELETE ON payroll FOR EACH ROW
BEGIN
  CALL recalc_account(OLD.account_id);
END$$

-- ---------- 4.6 account_transfers -> accounts ----------
CREATE TRIGGER trg_account_transfers_ai AFTER INSERT ON account_transfers FOR EACH ROW
BEGIN
  CALL recalc_account(NEW.from_account_id);
  CALL recalc_account(NEW.to_account_id);
END$$
CREATE TRIGGER trg_account_transfers_au AFTER UPDATE ON account_transfers FOR EACH ROW
BEGIN
  CALL recalc_account(NEW.from_account_id);
  CALL recalc_account(NEW.to_account_id);
  CALL recalc_account(OLD.from_account_id);
  CALL recalc_account(OLD.to_account_id);
END$$
CREATE TRIGGER trg_account_transfers_ad AFTER DELETE ON account_transfers FOR EACH ROW
BEGIN
  CALL recalc_account(OLD.from_account_id);
  CALL recalc_account(OLD.to_account_id);
END$$

-- ---------- 4.7 payroll_items -> payroll.allowances / deductions ----------
CREATE PROCEDURE recalc_payroll(IN p_payroll_id INT)
BEGIN
  UPDATE payroll
  SET allowances = COALESCE((SELECT SUM(amount) FROM payroll_items WHERE payroll_id = p_payroll_id AND item_type = 'allowance'), 0),
      deductions = COALESCE((SELECT SUM(amount) FROM payroll_items WHERE payroll_id = p_payroll_id AND item_type = 'deduction'), 0)
  WHERE id = p_payroll_id;
END$$

CREATE TRIGGER trg_payroll_items_ai AFTER INSERT ON payroll_items FOR EACH ROW
BEGIN
  CALL recalc_payroll(NEW.payroll_id);
END$$
CREATE TRIGGER trg_payroll_items_au AFTER UPDATE ON payroll_items FOR EACH ROW
BEGIN
  CALL recalc_payroll(NEW.payroll_id);
  IF OLD.payroll_id <> NEW.payroll_id THEN CALL recalc_payroll(OLD.payroll_id); END IF;
END$$
CREATE TRIGGER trg_payroll_items_ad AFTER DELETE ON payroll_items FOR EACH ROW
BEGIN
  CALL recalc_payroll(OLD.payroll_id);
END$$

-- ---------- 4.8 classes.current_count <- student_enrollments ----------
-- capacity-ga waxaa ilaaliya CHECK-ga classes (capacity = 0 -> xad la'aan)
CREATE PROCEDURE recalc_class_count(IN p_class_id INT)
BEGIN
  UPDATE classes
  SET current_count = (SELECT COUNT(*) FROM student_enrollments
                       WHERE class_id = p_class_id AND status = 'active')
  WHERE id = p_class_id;
END$$

CREATE TRIGGER trg_enrollments_ai AFTER INSERT ON student_enrollments FOR EACH ROW
BEGIN
  CALL recalc_class_count(NEW.class_id);
END$$
CREATE TRIGGER trg_enrollments_au AFTER UPDATE ON student_enrollments FOR EACH ROW
BEGIN
  CALL recalc_class_count(NEW.class_id);
  IF OLD.class_id <> NEW.class_id THEN CALL recalc_class_count(OLD.class_id); END IF;
END$$
CREATE TRIGGER trg_enrollments_ad AFTER DELETE ON student_enrollments FOR EACH ROW
BEGIN
  CALL recalc_class_count(OLD.class_id);
END$$

-- ---------- 4.9 activity_results: marks <= max_marks ----------
CREATE TRIGGER trg_activity_results_bi BEFORE INSERT ON activity_results FOR EACH ROW
BEGIN
  DECLARE v_max DECIMAL(6,2);
  DECLARE v_msg VARCHAR(255);
  SELECT max_marks INTO v_max FROM lesson_activities WHERE id = NEW.activity_id;
  IF NEW.marks > v_max THEN
    SET v_msg = CONCAT('Dhibcaha (', NEW.marks, ') waxay ka badan yihiin max_marks (', v_max, ')');
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;
END$$
CREATE TRIGGER trg_activity_results_bu BEFORE UPDATE ON activity_results FOR EACH ROW
BEGIN
  DECLARE v_max DECIMAL(6,2);
  DECLARE v_msg VARCHAR(255);
  SELECT max_marks INTO v_max FROM lesson_activities WHERE id = NEW.activity_id;
  IF NEW.marks > v_max THEN
    SET v_msg = CONCAT('Dhibcaha (', NEW.marks, ') waxay ka badan yihiin max_marks (', v_max, ')');
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;
END$$

-- ---------- 4.10 exam_schedules: room / class clash ----------
-- (PostgreSQL EXCLUDE USING gist -> halkan trigger)
CREATE PROCEDURE check_exam_clash(
  IN p_id INT, IN p_class_id INT, IN p_date DATE,
  IN p_start TIME, IN p_end TIME, IN p_status VARCHAR(20))
BEGIN
  IF p_status <> 'cancelled' THEN
    IF EXISTS (
      SELECT 1 FROM exam_schedules
      WHERE class_id = p_class_id AND exam_date = p_date AND status <> 'cancelled'
        AND id <> IFNULL(p_id, 0) AND start_time < p_end AND end_time > p_start
    ) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Fasalkan imtixaan kale ayuu waqtigan leeyahay (class clash)';
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_exam_schedules_bi BEFORE INSERT ON exam_schedules FOR EACH ROW
BEGIN
  CALL check_exam_clash(NULL, NEW.class_id, NEW.exam_date, NEW.start_time, NEW.end_time, NEW.status);
END$$
CREATE TRIGGER trg_exam_schedules_bu BEFORE UPDATE ON exam_schedules FOR EACH ROW
BEGIN
  CALL check_exam_clash(NEW.id, NEW.class_id, NEW.exam_date, NEW.start_time, NEW.end_time, NEW.status);
END$$

-- ---------- 4.11 helper columns (MariaDB) ----------
-- MariaDB ma oggola generated column ku dhisan column leh FK
-- ON DELETE SET NULL / CASCADE, sidaa darteed triggers ayaa buuxiya.
CREATE TRIGGER trg_syllabus_keys_bi BEFORE INSERT ON syllabus FOR EACH ROW
BEGIN
  SET NEW.term_key = IFNULL(NEW.term_id, 0);
END$$
CREATE TRIGGER trg_syllabus_keys_bu BEFORE UPDATE ON syllabus FOR EACH ROW
BEGIN
  SET NEW.term_key = IFNULL(NEW.term_id, 0);
END$$

CREATE TRIGGER trg_timetable_keys_bi BEFORE INSERT ON timetable FOR EACH ROW
BEGIN
  SET NEW.term_key         = IFNULL(NEW.term_id, 0);
  SET NEW.active_staff_key = IF(NEW.status = 'active', NEW.staff_id, NULL);
  SET NEW.active_class_key = IF(NEW.status = 'active', NEW.class_id, NULL);
  SET NEW.active_room_key  = IF(NEW.status = 'active', NEW.room_id,  NULL);
END$$
CREATE TRIGGER trg_timetable_keys_bu BEFORE UPDATE ON timetable FOR EACH ROW
BEGIN
  SET NEW.term_key         = IFNULL(NEW.term_id, 0);
  SET NEW.active_staff_key = IF(NEW.status = 'active', NEW.staff_id, NULL);
  SET NEW.active_class_key = IF(NEW.status = 'active', NEW.class_id, NULL);
  SET NEW.active_room_key  = IF(NEW.status = 'active', NEW.room_id,  NULL);
END$$

CREATE TRIGGER trg_settings_keys_bi BEFORE INSERT ON settings FOR EACH ROW
BEGIN
  SET NEW.branch_key = IFNULL(NEW.branch_id, 0);
END$$
CREATE TRIGGER trg_settings_keys_bu BEFORE UPDATE ON settings FOR EACH ROW
BEGIN
  SET NEW.branch_key = IFNULL(NEW.branch_id, 0);
END$$

-- ON DELETE SET NULL (FK) trigger ma kiciyo, sidaa darteed marka term ama
-- room la tirtiro, halkan ayaa NULL looga dhigaa si helper columns-ku u saxnaadaan.
CREATE TRIGGER trg_terms_bd BEFORE DELETE ON terms FOR EACH ROW
BEGIN
  UPDATE syllabus  SET term_id = NULL WHERE term_id = OLD.id;
  UPDATE timetable SET term_id = NULL WHERE term_id = OLD.id;
END$$
CREATE TRIGGER trg_rooms_bd BEFORE DELETE ON rooms FOR EACH ROW
BEGIN
  UPDATE timetable SET room_id = NULL WHERE room_id = OLD.id;
END$$

DELIMITER ;

-- =========================================================
-- DONE — 59 tables
-- =========================================================
