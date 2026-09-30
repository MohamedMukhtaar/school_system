// Declarative definitions for every record-based module. One field list drives the form (with
// dropdowns bound to other collections), the datatable columns, filters, import and export.
import { ReactNode } from "react";
import type { Choice } from "../components/SearchSelect";
import type { Column } from "../components/DataTable";
import {
    ACADEMIC_YEAR, BILLED_MONTHS, CollectionKey, Collections, collectionApi, DISTRICTS, Rec, studentMetrics, TERMS, todayIso,
} from "./schoolData";

export type Db = Collections;
export type Row = Rec;

export type Field = {
    key: string;
    label: string;
    required?: boolean;
    type?: "text" | "number" | "money" | "date" | "month" | "time" | "email" | "textarea" | "select";
    /** Fixed options for a select. */
    options?: string[];
    /** Options taken from another module (value stored, label shown). */
    choices?: (db: Db) => Choice[];
    default?: string | ((db: Db) => string);
    placeholder?: string;
    hint?: string;
    min?: number;
    max?: number;
    full?: boolean;
    /** Show in the table (default true, except textareas). */
    list?: boolean;
    /** Show as a toolbar filter. */
    filter?: boolean;
    aliases?: string[];
};

export type Kpi = { label: string; value: ReactNode; hint?: string; tone?: string };

export type EntityConfig = {
    key: CollectionKey;
    path: string;
    group: string;
    title: string;
    singular: string;
    description: string;
    /** "auto": IDs are generated from idPrefix. "manual": the first field is the ID (e.g. class code). */
    idMode: "auto" | "manual";
    idPrefix?: string;
    idSize?: number;
    idLabel: string;
    fields: Field[];
    /** People modules: avatar + name in the first column and photo upload in the form. */
    person?: { nameKey: string; subKey?: string };
    /** Column rendered bold as the record's main label. */
    primary?: string;
    extraColumns?: (db: Db) => Column<Row>[];
    kpis?: (rows: Row[], db: Db) => Kpi[];
    validate?: (row: Row, db: Db, editingId: string | null) => string[];
    afterSave?: (row: Row, db: Db) => void;
    deleteGuard?: (rows: Row[], db: Db) => string | null;
    deleteNote?: (rows: Row[], db: Db) => string;
    afterDelete?: (ids: Set<string>, db: Db) => void;
    hasDetails?: boolean;
};

/* --------------------------------- Choices -------------------------------- */

const byName = (rows: Rec[]) => rows.map(r => ({ value: String(r.name), label: String(r.name) }));
export const choice = {
    years: (db: Db) => db.academicYears.map(y => ({ value: y.id, label: y.id, hint: String(y.status) })),
    classes: (db: Db) => db.classes.map(c => ({ value: c.id, label: c.name, hint: c.id })),
    students: (db: Db) => db.students.map(s => ({ value: s.id, label: s.name, hint: `${s.id} · ${db.classes.find(c => c.id === s.classId)?.name || s.classId}` })),
    teachers: (db: Db) => db.teachers.map(t => ({ value: t.id, label: t.name, hint: t.subject })),
    employees: (db: Db) => [...db.teachers.map(t => ({ value: t.id, label: t.name, hint: `Teacher · ${t.subject}` })), ...db.staff.map(s => ({ value: s.id, label: String(s.name), hint: String(s.designation) }))],
    people: (db: Db) => [...choice.students(db), ...choice.employees(db)],
    subjects: (db: Db) => byName(db.subjects),
    levels: (db: Db) => byName(db.levels),
    departments: (db: Db) => byName(db.departments),
    shifts: (db: Db) => byName(db.shifts),
    exams: (db: Db) => db.exams.map(e => ({ value: e.id, label: e.name, hint: e.id })),
    charges: (db: Db) => db.expenseCharges.map(c => ({ value: c.id, label: String(c.name), hint: String(c.category) })),
    expenses: (db: Db) => db.expenses.map(e => ({ value: e.id, label: String(e.title), hint: `$${e.amount}` })),
    feeTypes: (db: Db) => [...new Set(db.feeStructure.map(f => String(f.name)))].map(n => ({ value: n, label: n })),
    books: (db: Db) => db.books.map(b => ({ value: b.id, label: String(b.title), hint: String(b.author) })),
    members: (db: Db) => db.libraryMembers.map(m => ({ value: m.id, label: choice.people(db).find(p => p.value === m.personId)?.label || String(m.personId), hint: String(m.memberType) })),
    drivers: (db: Db) => byName(db.drivers).map((c, i) => ({ ...c, value: db.drivers[i].id })),
    vehicles: (db: Db) => db.vehicles.map(v => ({ value: v.id, label: String(v.name), hint: String(v.registration) })),
};

const status = (options = ["Active", "Inactive"], filter = false): Field => ({ key: "status", label: "Status", type: "select", options, default: options[0], filter });
const year: Field = { key: "academicYear", label: "Academic Year", required: true, type: "select", choices: choice.years, default: ACADEMIC_YEAR, filter: true };
const genders = ["Male", "Female"];
const methods = ["Cash", "EVC Plus", "Bank Transfer"];
const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const endAfterStart = (startKey: string, endKey: string, label: string) => (row: Row) => row[startKey] && row[endKey] && String(row[endKey]) < String(row[startKey]) ? [`${label} must be after the start`] : [];
const unique = (db: Db, key: CollectionKey, row: Row, editingId: string | null, keys: string[], message: string) =>
    (db[key] as Rec[]).some(r => r.id !== editingId && keys.every(k => String(r[k]) === String(row[k]))) ? [message] : [];
const personName = (db: Db, id: string) => choice.people(db).find(p => p.value === id)?.label || id;

/* ---------------------------------- Groups -------------------------------- */

export const GROUPS: Record<string, { label: string; path: string }[]> = {
    students: [{ label: "Students", path: "/students" }, { label: "Parents", path: "/students/parents" }, { label: "Addresses", path: "/students/addresses" }, { label: "Shifts", path: "/students/shifts" }, { label: "Student Classes", path: "/students/classes" }],
    academics: [{ label: "Academic Years", path: "/academics" }, { label: "Levels", path: "/academics/levels" }, { label: "Classes", path: "/academics/classes" }, { label: "Subjects", path: "/academics/subjects" }, { label: "Subject Classes", path: "/academics/subject-classes" }],
    staff: [{ label: "Teachers", path: "/teachers" }, { label: "Staff", path: "/staff" }, { label: "Departments", path: "/departments" }, { label: "Payroll", path: "/payroll" }],
    attendance: [{ label: "Student Attendance", path: "/attendance/students" }, { label: "Staff Attendance", path: "/attendance/staff" }, { label: "Leave Requests", path: "/attendance/leaves" }],
    exams: [{ label: "Exams", path: "/exams" }, { label: "Registrations", path: "/exams/registrations" }, { label: "Schedules", path: "/exams/schedules" }, { label: "Results", path: "/exams/results" }, { label: "Grades", path: "/exams/grades" }],
    expenses: [{ label: "Expenses", path: "/expenses" }, { label: "Expense Charges", path: "/expenses/charges" }, { label: "Expense Payments", path: "/expenses/payments" }],
    finance: [{ label: "Fee Collection", path: "/finance/fees" }, { label: "Fee Structure", path: "/finance/structure" }],
    library: [{ label: "Books", path: "/library/books" }, { label: "Issues & Returns", path: "/library/issues" }, { label: "Members", path: "/library/members" }],
    transport: [{ label: "Vehicles", path: "/transport/vehicles" }, { label: "Routes", path: "/transport/routes" }, { label: "Drivers", path: "/transport/drivers" }],
    communication: [{ label: "Announcements", path: "/communication/announcements" }, { label: "Events", path: "/communication/events" }, { label: "Messages", path: "/communication/messages" }],
};

/* ---------------------------------- Modules ------------------------------- */

export const ENTITIES: EntityConfig[] = [
    /* ------------------------------- Students ------------------------------- */
    {
        key: "students", path: "/students", group: "students", title: "Students", singular: "Student", description: "Manage student profiles, enrollment, guardians and class placement.",
        idMode: "auto", idPrefix: "STU-2026-", idLabel: "Admission No", person: { nameKey: "name", subKey: "email" }, hasDetails: true,
        fields: [
            { key: "name", label: "Full Name", required: true, aliases: ["student name", "name"] },
            { key: "gender", label: "Gender", required: true, type: "select", options: genders, filter: true },
            { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, filter: true, aliases: ["class name", "class code", "grade"] },
            { key: "dob", label: "Date of Birth", type: "date", aliases: ["dob", "birth date"] },
            { key: "admissionDate", label: "Admission Date", type: "date", default: () => todayIso() },
            { key: "guardian", label: "Guardian Name", aliases: ["parent", "guardian"] },
            { key: "phone", label: "Guardian Phone", aliases: ["phone", "mobile"] },
            { key: "email", label: "Email Address", type: "email", list: false, aliases: ["email"] },
            status(),
            { key: "address", label: "Address", full: true, list: false },
        ],
        kpis: rows => [
            { label: "Total Students", value: rows.length, hint: `${rows.filter(s => s.status === "Active").length} active` },
            { label: "Male", value: rows.filter(s => s.gender === "Male").length, hint: "Male students", tone: "secondary" },
            { label: "Female", value: rows.filter(s => s.gender === "Female").length, hint: "Female students", tone: "teal" },
            { label: "Classes", value: new Set(rows.map(s => s.classId)).size, hint: `Academic year ${ACADEMIC_YEAR}`, tone: "info" },
        ],
        afterSave: (row, db) => {
            // keep the current-year enrollment in step with the student's class
            const existing = db.enrollments.find(e => e.studentId === row.id && e.academicYear === ACADEMIC_YEAR);
            const api = collectionApi("enrollments");
            if (existing) { if (existing.classId !== row.classId || existing.status !== row.status) api.update({ ...existing, classId: String(row.classId), status: String(row.status) }); }
            else api.add({ id: `ENR-${String(row.id).slice(-3)}-${Date.now().toString(36).slice(-3)}`, academicYear: ACADEMIC_YEAR, studentId: row.id, classId: String(row.classId), rollNo: db.enrollments.filter(e => e.classId === row.classId && e.academicYear === ACADEMIC_YEAR).length + 1, status: String(row.status) });
        },
        deleteNote: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.results.filter(r => ids.has(r.studentId)).length; return n ? `${n} exam marks and their attendance records will also be removed.` : ""; },
        afterDelete: (ids, db) => {
            collectionApi("results").replaceAll(db.results.filter(r => !ids.has(r.studentId)));
            collectionApi("attendance").replaceAll(db.attendance.filter(r => !ids.has(r.studentId)));
            collectionApi("enrollments").replaceAll(db.enrollments.filter(r => !ids.has(String(r.studentId))));
        },
    },
    {
        key: "parents", path: "/students/parents", group: "students", title: "Parents & Guardians", singular: "Parent", description: "Parents and guardians linked to each student, with contact details.",
        idMode: "auto", idPrefix: "PAR-", idSize: 4, idLabel: "Parent ID", primary: "name",
        fields: [
            { key: "name", label: "Parent Name", required: true },
            { key: "relationship", label: "Relationship", required: true, type: "select", options: ["Father", "Mother", "Guardian", "Other"], filter: true },
            { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
            { key: "phone", label: "Phone Number", required: true },
            { key: "email", label: "Email Address", type: "email" },
            { key: "occupation", label: "Occupation" },
            status(),
        ],
    },
    {
        key: "addresses", path: "/students/addresses", group: "students", title: "Student Addresses", singular: "Address", description: "Home and emergency addresses for each student.",
        idMode: "auto", idPrefix: "ADR-", idSize: 4, idLabel: "Address ID",
        fields: [
            { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
            { key: "type", label: "Address Type", required: true, type: "select", options: ["Home", "Emergency", "Mailing"], filter: true },
            { key: "addressLine", label: "Address Line", required: true },
            { key: "district", label: "District", required: true, type: "select", options: DISTRICTS, filter: true },
            { key: "city", label: "City", default: "Mogadishu" },
            { key: "country", label: "Country", default: "Somalia" },
        ],
    },
    {
        key: "shifts", path: "/students/shifts", group: "students", title: "Shifts", singular: "Shift", description: "School shifts with their start and end times.",
        idMode: "auto", idPrefix: "SH-", idSize: 2, idLabel: "Shift ID", primary: "name",
        fields: [
            { key: "name", label: "Shift Name", required: true },
            { key: "startTime", label: "Start Time", required: true, type: "time" },
            { key: "endTime", label: "End Time", required: true, type: "time" },
            status(),
            { key: "description", label: "Description", type: "textarea", full: true },
        ],
        extraColumns: db => [{ key: "classes", header: "Classes", align: "center", value: r => db.classes.filter(c => c.shift === r.name).length }],
        validate: endAfterStart("startTime", "endTime", "End time"),
    },
    {
        key: "enrollments", path: "/students/classes", group: "students", title: "Student Classes", singular: "Student Class", description: "Assign students to a class for each academic year.",
        idMode: "auto", idPrefix: "ENR-", idLabel: "Enrollment ID",
        fields: [
            year,
            { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
            { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, filter: true },
            { key: "rollNo", label: "Roll Number", type: "number", min: 1 },
            status(["Active", "Promoted", "Transferred", "Inactive"], true),
        ],
        validate: (row, db, editingId) => {
            const errors = unique(db, "enrollments", row, editingId, ["studentId", "academicYear"], "This student already has a class for that academic year.");
            const cls = db.classes.find(c => c.id === row.classId);
            const taken = db.enrollments.filter(e => e.id !== editingId && e.classId === row.classId && e.academicYear === row.academicYear && e.status === "Active").length;
            if (cls && row.status === "Active" && taken >= cls.capacity) errors.push(`${cls.name} is full (${cls.capacity} students).`);
            return errors;
        },
        afterSave: (row, db) => {
            // the current-year enrollment decides the student's class
            if (row.academicYear !== ACADEMIC_YEAR) return;
            const student = db.students.find(s => s.id === row.studentId);
            if (student && student.classId !== row.classId) collectionApi("students").update({ ...student, classId: String(row.classId) });
        },
    },

    /* ------------------------------- Academics ------------------------------ */
    {
        key: "academicYears", path: "/academics", group: "academics", title: "Academic Years", singular: "Academic Year", description: "Academic years, their dates, number of terms and which one is current.",
        idMode: "manual", idLabel: "Academic Year", primary: "id",
        fields: [
            { key: "id", label: "Academic Year", required: true, placeholder: "e.g. 2027/28" },
            { key: "name", label: "Display Name", placeholder: "Academic Year 2027/28" },
            { key: "startDate", label: "Start Date", required: true, type: "date" },
            { key: "endDate", label: "End Date", required: true, type: "date" },
            { key: "terms", label: "Number of Terms", type: "number", min: 1, max: 4, default: "3" },
            status(["Active", "Upcoming", "Closed"]),
        ],
        validate: (row, db, editingId) => [
            ...(/^\d{4}\/\d{2}$/.test(row.id) ? [] : ["Academic year must look like 2027/28"]),
            ...endAfterStart("startDate", "endDate", "End date")(row),
            ...(row.status === "Active" && db.academicYears.some(y => y.id !== editingId && y.status === "Active") ? ["Only one academic year can be active. Close the current one first."] : []),
        ],
        extraColumns: db => [{ key: "classes", header: "Enrollments", align: "center", value: r => db.enrollments.filter(e => e.academicYear === r.id).length }],
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); return db.enrollments.some(e => ids.has(String(e.academicYear))) ? "Students are enrolled in this academic year. Remove their enrollments first." : null; },
    },
    {
        key: "levels", path: "/academics/levels", group: "academics", title: "Levels", singular: "Level", description: "Grade levels used to organise classes, subjects and fees.",
        idMode: "auto", idPrefix: "LVL-", idSize: 2, idLabel: "Level ID", primary: "name",
        fields: [
            { key: "name", label: "Level Name", required: true, placeholder: "e.g. Grade 6" },
            { key: "code", label: "Level Code", required: true, placeholder: "e.g. G6" },
            { key: "stage", label: "Stage", type: "select", options: ["Primary", "Intermediate", "Secondary"], filter: true },
            { key: "order", label: "Display Order", type: "number", min: 1 },
            status(),
        ],
        extraColumns: db => [{ key: "classes", header: "Classes", align: "center", value: r => db.classes.filter(c => c.level === r.name).length }],
        deleteGuard: (rows, db) => { const names = new Set(rows.map(r => String(r.name))); return db.classes.some(c => names.has(c.level)) ? "Classes use this level. Move or delete those classes first." : null; },
    },
    {
        key: "classes", path: "/academics/classes", group: "academics", title: "Classes", singular: "Class", description: "Classes and sections with their room, capacity, shift and class teacher.",
        idMode: "manual", idLabel: "Class Code", primary: "name",
        fields: [
            { key: "id", label: "Class Code", required: true, placeholder: "e.g. G8C", aliases: ["code"] },
            { key: "level", label: "Level", required: true, type: "select", choices: choice.levels, filter: true },
            { key: "section", label: "Section", required: true, placeholder: "e.g. C" },
            { key: "name", label: "Class Name", placeholder: "Defaults to Level - Section" },
            { key: "room", label: "Room" },
            { key: "capacity", label: "Capacity", type: "number", min: 1, max: 200, default: "35" },
            { key: "classTeacher", label: "Class Teacher", type: "select", choices: choice.teachers },
            { key: "shift", label: "Shift", type: "select", choices: choice.shifts, default: "Morning" },
            status(),
        ],
        extraColumns: db => [{ key: "students", header: "Students", value: r => db.students.filter(s => s.classId === r.id && s.status === "Active").length, render: r => { const n = db.students.filter(s => s.classId === r.id && s.status === "Active").length; return <div className="capacity-cell"><span><b>{n}</b> / {r.capacity}</span><i><em style={{ width: `${Math.min(100, n / Math.max(1, Number(r.capacity)) * 100)}%` }}/></i></div>; } }],
        validate: row => { if (!row.name) row.name = `${row.level} - ${String(row.section).toUpperCase()}`; row.id = String(row.id).toUpperCase(); if (!row.room) row.room = `Room ${row.id}`; return []; },
        kpis: (rows, db) => {
            const seats = rows.reduce((a, c) => a + db.students.filter(s => s.classId === c.id && s.status === "Active").length, 0), capacity = rows.reduce((a, c) => a + Number(c.capacity), 0);
            return [
                { label: "Total Classes", value: rows.length, hint: `${new Set(rows.map(c => c.level)).size} levels` },
                { label: "Enrolled Students", value: seats, hint: "Active students", tone: "secondary" },
                { label: "Capacity Used", value: `${Math.round(seats / Math.max(1, capacity) * 100)}%`, hint: `${capacity} seats`, tone: "teal" },
                { label: "No Class Teacher", value: rows.filter(c => !c.classTeacher).length, hint: "Need assignment", tone: "info" },
            ];
        },
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.students.filter(s => ids.has(s.classId)).length; return n ? `${n} student${n === 1 ? " is" : "s are"} assigned to ${rows.length === 1 ? "this class" : "these classes"}. Reassign them first.` : null; },
    },
    {
        key: "subjects", path: "/academics/subjects", group: "academics", title: "Subjects", singular: "Subject", description: "Subjects taught at the school and their weekly periods.",
        idMode: "auto", idPrefix: "SUB-", idLabel: "Subject ID", primary: "name",
        fields: [
            { key: "name", label: "Subject Name", required: true },
            { key: "code", label: "Subject Code", required: true },
            { key: "type", label: "Subject Type", type: "select", options: ["Core", "Elective"], filter: true },
            { key: "periods", label: "Weekly Periods", type: "number", min: 1, max: 10, default: "3" },
            status(),
        ],
        extraColumns: db => [{ key: "teachers", header: "Teachers", align: "center", value: r => db.teachers.filter(t => t.subject === r.name).length }],
        validate: (row, db, editingId) => unique(db, "subjects", row, editingId, ["name"], "A subject with this name already exists."),
    },
    {
        key: "subjectClasses", path: "/academics/subject-classes", group: "academics", title: "Subject Classes", singular: "Subject Class", description: "Which teacher teaches each subject in each class, per academic year.",
        idMode: "auto", idPrefix: "SC-", idLabel: "ID",
        fields: [
            year,
            { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, filter: true },
            { key: "subject", label: "Subject", required: true, type: "select", choices: choice.subjects, filter: true },
            { key: "teacherId", label: "Teacher", required: true, type: "select", choices: choice.teachers },
            { key: "periods", label: "Weekly Periods", type: "number", min: 1, max: 10, default: "4" },
            status(),
        ],
        extraColumns: db => [{ key: "scheduled", header: "Scheduled", align: "center", value: r => db.timetable.filter(s => s.classId === r.classId && s.subject === r.subject).length }],
        validate: (row, db, editingId) => unique(db, "subjectClasses", row, editingId, ["academicYear", "classId", "subject"], "This subject is already assigned for that class and year."),
    },

    /* ---------------------------- Teachers & staff -------------------------- */
    {
        key: "teachers", path: "/teachers", group: "staff", title: "Teachers", singular: "Teacher", description: "Teaching staff, their subjects, departments and weekly workload.",
        idMode: "auto", idPrefix: "TCH-", idLabel: "Employee ID", person: { nameKey: "name", subKey: "email" }, hasDetails: true,
        fields: [
            { key: "name", label: "Full Name", required: true, aliases: ["teacher name", "name"] },
            { key: "gender", label: "Gender", required: true, type: "select", options: genders },
            { key: "subject", label: "Primary Subject", required: true, type: "select", choices: choice.subjects, filter: true, aliases: ["subject"] },
            { key: "department", label: "Department", type: "select", choices: choice.departments, filter: true },
            { key: "qualification", label: "Qualification" },
            { key: "phone", label: "Phone Number", aliases: ["phone", "mobile"] },
            { key: "email", label: "Email Address", type: "email", list: false },
            { key: "joinDate", label: "Joining Date", type: "date", default: () => todayIso() },
            { key: "maxPeriods", label: "Max Periods / Week", type: "number", min: 1, max: 40, default: "28" },
            status(),
        ],
        extraColumns: db => [{ key: "load", header: "Weekly Periods", value: r => db.timetable.filter(s => s.teacherId === r.id).length, render: r => { const n = db.timetable.filter(s => s.teacherId === r.id).length; return <span className={`badge ${n > Number(r.maxPeriods) ? "badge-soft-danger" : "badge-soft-info"}`}>{n} / {r.maxPeriods}</span>; } }],
        kpis: (rows, db) => [
            { label: "Total Teachers", value: rows.length, hint: `${rows.filter(t => t.status === "Active").length} active` },
            { label: "Subjects Covered", value: new Set(rows.map(t => t.subject)).size, hint: `of ${db.subjects.length} subjects`, tone: "secondary" },
            { label: "Scheduled Periods", value: db.timetable.length, hint: "Per week", tone: "teal" },
            { label: "Over Max Load", value: rows.filter(t => db.timetable.filter(s => s.teacherId === t.id).length > Number(t.maxPeriods)).length, hint: "Above weekly limit", tone: "info" },
        ],
        deleteNote: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.timetable.filter(s => ids.has(s.teacherId)).length; return n ? `${n} timetable periods will become unassigned.` : ""; },
        afterDelete: (ids, db) => collectionApi("timetable").replaceAll(db.timetable.filter(s => !ids.has(s.teacherId))),
    },
    {
        key: "staff", path: "/staff", group: "staff", title: "Staff", singular: "Staff Member", description: "Administrative and support staff records.",
        idMode: "auto", idPrefix: "STF-", idLabel: "Employee ID", person: { nameKey: "name", subKey: "designation" },
        fields: [
            { key: "name", label: "Full Name", required: true },
            { key: "gender", label: "Gender", required: true, type: "select", options: genders },
            { key: "department", label: "Department", required: true, type: "select", choices: choice.departments, filter: true },
            { key: "designation", label: "Designation", required: true },
            { key: "phone", label: "Phone Number" },
            { key: "email", label: "Email Address", type: "email", list: false },
            { key: "joinDate", label: "Joining Date", type: "date", default: () => todayIso() },
            { key: "salary", label: "Monthly Salary", type: "money", min: 0 },
            status(),
        ],
    },
    {
        key: "departments", path: "/departments", group: "staff", title: "Departments", singular: "Department", description: "Academic and administrative departments and their heads.",
        idMode: "auto", idPrefix: "DEP-", idSize: 2, idLabel: "Department ID", primary: "name",
        fields: [
            { key: "name", label: "Department Name", required: true },
            { key: "type", label: "Type", required: true, type: "select", options: ["Academic", "Administrative"], filter: true },
            { key: "head", label: "Head of Department", type: "select", choices: choice.employees },
            { key: "location", label: "Office Location" },
            status(),
        ],
        extraColumns: db => [{ key: "members", header: "Members", align: "center", value: r => db.teachers.filter(t => t.department === r.name).length + db.staff.filter(s => s.department === r.name).length }],
    },
    {
        key: "payroll", path: "/payroll", group: "staff", title: "Payroll", singular: "Payroll Entry", description: "Monthly salary payments for teachers and staff.",
        idMode: "auto", idPrefix: "PAY-", idLabel: "Payroll ID",
        fields: [
            { key: "employeeId", label: "Employee", required: true, type: "select", choices: choice.employees },
            { key: "period", label: "Pay Period", required: true, type: "month", filter: true, default: () => todayIso().slice(0, 7) },
            { key: "basic", label: "Basic Salary", required: true, type: "money", min: 0 },
            { key: "allowances", label: "Allowances", type: "money", min: 0, default: "0" },
            { key: "deductions", label: "Deductions", type: "money", min: 0, default: "0" },
            { key: "method", label: "Payment Method", type: "select", options: methods, default: "Bank Transfer" },
            status(["Pending", "Paid"], true),
        ],
        extraColumns: () => [{ key: "net", header: "Net Salary", value: r => Number(r.basic) + Number(r.allowances || 0) - Number(r.deductions || 0), render: r => <b>{money(Number(r.basic) + Number(r.allowances || 0) - Number(r.deductions || 0))}</b> }],
        validate: (row, db, editingId) => unique(db, "payroll", row, editingId, ["employeeId", "period"], "This employee already has a payroll entry for that month."),
        kpis: rows => {
            const net = (r: Row) => Number(r.basic) + Number(r.allowances || 0) - Number(r.deductions || 0);
            const latest = rows.map(r => String(r.period)).sort().pop() || "";
            const month = rows.filter(r => r.period === latest);
            return [
                { label: "Pay Period", value: latest || "—", hint: `${month.length} employees` },
                { label: "Total Net Pay", value: money(month.reduce((a, r) => a + net(r), 0)), tone: "secondary" },
                { label: "Paid", value: money(month.filter(r => r.status === "Paid").reduce((a, r) => a + net(r), 0)), tone: "teal" },
                { label: "Pending", value: money(month.filter(r => r.status === "Pending").reduce((a, r) => a + net(r), 0)), tone: "info" },
            ];
        },
    },

    /* ------------------------------- Attendance ------------------------------ */
    {
        key: "leaves", path: "/attendance/leaves", group: "attendance", title: "Leave Requests", singular: "Leave Request", description: "Leave applications from students and staff.",
        idMode: "auto", idPrefix: "LV-", idLabel: "Request ID",
        fields: [
            { key: "applicantId", label: "Applicant", required: true, type: "select", choices: choice.people },
            { key: "leaveType", label: "Leave Type", required: true, type: "select", options: ["Sick Leave", "Annual Leave", "Family Event", "Maternity Leave", "Other"], filter: true },
            { key: "startDate", label: "Start Date", required: true, type: "date", default: () => todayIso() },
            { key: "endDate", label: "End Date", required: true, type: "date", default: () => todayIso() },
            status(["Pending", "Approved", "Rejected"], true),
            { key: "reason", label: "Reason", type: "textarea", full: true },
        ],
        extraColumns: () => [{ key: "days", header: "Days", align: "center", value: r => Math.max(1, Math.round((new Date(String(r.endDate)).getTime() - new Date(String(r.startDate)).getTime()) / 86400000) + 1) }],
        validate: endAfterStart("startDate", "endDate", "End date"),
    },

    /* ------------------------------ Examinations ----------------------------- */
    {
        key: "exams", path: "/exams", group: "exams", title: "Exams", singular: "Exam", description: "Examinations for each academic year and term, with marks settings.",
        idMode: "manual", idLabel: "Exam Code", primary: "name",
        fields: [
            { key: "id", label: "Exam Code", required: true, placeholder: "e.g. T2-MID" },
            { key: "name", label: "Exam Name", required: true },
            year,
            { key: "term", label: "Term", required: true, type: "select", options: TERMS, filter: true },
            { key: "startDate", label: "Start Date", type: "date" },
            { key: "endDate", label: "End Date", type: "date" },
            { key: "maxMarks", label: "Maximum Marks", type: "number", min: 1, default: "100" },
            { key: "passMarks", label: "Pass Marks", type: "number", min: 0, default: "50" },
            status(["Draft", "Published"], true),
        ],
        extraColumns: db => [{ key: "marks", header: "Marks Entered", align: "center", value: r => db.results.filter(x => x.examId === r.id).length }],
        validate: row => [...endAfterStart("startDate", "endDate", "End date")(row), ...(Number(row.passMarks) > Number(row.maxMarks) ? ["Pass marks cannot exceed maximum marks"] : [])],
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.results.filter(r => ids.has(r.examId)).length; return n ? `${n} marks are recorded for this exam. Delete them from Results first.` : null; },
    },
    {
        key: "examRegistrations", path: "/exams/registrations", group: "exams", title: "Exam Registrations", singular: "Registration", description: "Students registered to sit each examination.",
        idMode: "auto", idPrefix: "REG-", idSize: 4, idLabel: "Registration ID",
        fields: [
            { key: "examId", label: "Exam", required: true, type: "select", choices: choice.exams, filter: true },
            { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
            { key: "classId", label: "Class", type: "select", choices: choice.classes, filter: true, hint: "Filled from the student when empty" },
            { key: "date", label: "Registration Date", type: "date", default: () => todayIso() },
            status(["Approved", "Pending", "Rejected"], true),
        ],
        validate: (row, db, editingId) => { if (!row.classId) row.classId = db.students.find(s => s.id === row.studentId)?.classId || ""; return unique(db, "examRegistrations", row, editingId, ["examId", "studentId"], "This student is already registered for that exam."); },
    },
    {
        key: "examSchedules", path: "/exams/schedules", group: "exams", title: "Exam Schedules", singular: "Schedule", description: "Exam papers by class and subject, with date, time, room and invigilator.",
        idMode: "auto", idPrefix: "ES-", idSize: 4, idLabel: "Schedule ID",
        fields: [
            { key: "examId", label: "Exam", required: true, type: "select", choices: choice.exams, filter: true },
            { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, filter: true },
            { key: "subject", label: "Subject", required: true, type: "select", choices: choice.subjects },
            { key: "date", label: "Exam Date", required: true, type: "date" },
            { key: "startTime", label: "Start Time", required: true, type: "time", default: "08:00" },
            { key: "endTime", label: "End Time", required: true, type: "time", default: "10:00" },
            { key: "room", label: "Room" },
            { key: "invigilatorId", label: "Invigilator", type: "select", choices: choice.teachers },
        ],
        validate: (row, db, editingId) => {
            const errors = endAfterStart("startTime", "endTime", "End time")(row);
            const overlaps = db.examSchedules.filter(s => s.id !== editingId && s.date === row.date && String(s.startTime) < String(row.endTime) && String(row.startTime) < String(s.endTime));
            if (overlaps.some(s => s.classId === row.classId)) errors.push("This class already has a paper at that time.");
            if (row.invigilatorId && overlaps.some(s => s.invigilatorId === row.invigilatorId)) errors.push("The invigilator is supervising another paper at that time.");
            if (row.room && overlaps.some(s => s.room === row.room)) errors.push("The room is already used at that time.");
            return errors;
        },
    },

    /* --------------------------------- Expenses ------------------------------ */
    {
        key: "expenses", path: "/expenses", group: "expenses", title: "Expenses", singular: "Expense", description: "School operating expenses by charge.",
        idMode: "auto", idPrefix: "EXP-", idSize: 4, idLabel: "Expense ID", primary: "title",
        fields: [
            { key: "title", label: "Expense Title", required: true },
            { key: "chargeId", label: "Expense Charge", required: true, type: "select", choices: choice.charges, filter: true },
            { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
            { key: "date", label: "Expense Date", required: true, type: "date", default: () => todayIso() },
            { key: "reference", label: "Reference" },
            status(["Approved", "Pending", "Rejected"], true),
            { key: "description", label: "Description", type: "textarea", full: true },
        ],
        kpis: rows => {
            const month = todayIso().slice(0, 7);
            return [
                { label: "Total Expenses", value: money(rows.filter(r => r.status === "Approved").reduce((a, r) => a + Number(r.amount), 0)), hint: `${rows.length} records` },
                { label: "This Month", value: money(rows.filter(r => String(r.date).startsWith(month) && r.status === "Approved").reduce((a, r) => a + Number(r.amount), 0)), tone: "secondary" },
                { label: "Pending Approval", value: rows.filter(r => r.status === "Pending").length, tone: "teal" },
                { label: "Largest Expense", value: money(Math.max(0, ...rows.map(r => Number(r.amount)))), tone: "info" },
            ];
        },
    },
    {
        key: "expenseCharges", path: "/expenses/charges", group: "expenses", title: "Expense Charges", singular: "Expense Charge", description: "Expense categories and their default amounts.",
        idMode: "auto", idPrefix: "CHG-", idSize: 2, idLabel: "Charge ID", primary: "name",
        fields: [
            { key: "name", label: "Charge Name", required: true },
            { key: "category", label: "Category", required: true, type: "select", options: ["Utilities", "Supplies", "Maintenance", "Transport", "Activities", "Salaries", "Other"], filter: true },
            { key: "defaultAmount", label: "Default Amount", type: "money", min: 0 },
            status(),
            { key: "description", label: "Description", type: "textarea", full: true },
        ],
        extraColumns: db => [{ key: "spent", header: "Total Spent", value: r => db.expenses.filter(e => e.chargeId === r.id && e.status === "Approved").reduce((a, e) => a + Number(e.amount), 0), render: r => money(db.expenses.filter(e => e.chargeId === r.id && e.status === "Approved").reduce((a, e) => a + Number(e.amount), 0)) }],
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); return db.expenses.some(e => ids.has(String(e.chargeId))) ? "Expenses use this charge. Reassign them first." : null; },
    },
    {
        key: "expensePayments", path: "/expenses/payments", group: "expenses", title: "Expense Payments", singular: "Expense Payment", description: "Payments made against approved expenses.",
        idMode: "auto", idPrefix: "EPY-", idSize: 4, idLabel: "Payment ID",
        fields: [
            { key: "expenseId", label: "Expense", required: true, type: "select", choices: choice.expenses },
            { key: "payee", label: "Payee", required: true },
            { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
            { key: "date", label: "Payment Date", required: true, type: "date", default: () => todayIso() },
            { key: "method", label: "Payment Method", type: "select", options: methods, filter: true },
            { key: "reference", label: "Reference" },
            status(["Paid", "Pending"], true),
        ],
    },

    /* --------------------------------- Finance ------------------------------- */
    {
        key: "feePayments", path: "/finance/fees", group: "finance", title: "Fee Collection", singular: "Payment", description: "Fee receipts collected from students.",
        idMode: "auto", idPrefix: "RCPT-", idSize: 4, idLabel: "Receipt No",
        fields: [
            { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
            { key: "feeType", label: "Fee Type", required: true, type: "select", choices: choice.feeTypes, filter: true },
            { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
            { key: "date", label: "Payment Date", required: true, type: "date", default: () => todayIso() },
            { key: "method", label: "Payment Method", required: true, type: "select", options: methods, default: "Cash", filter: true },
            { key: "reference", label: "Reference Number" },
            status(["Paid", "Cancelled"]),
        ],
        extraColumns: db => [{ key: "class", header: "Class", value: r => { const s = db.students.find(x => x.id === r.studentId); return db.classes.find(c => c.id === s?.classId)?.name || "—"; } }],
        kpis: (rows, db) => {
            const active = db.students.filter(s => s.status === "Active").map(studentMetrics);
            const expected = active.reduce((a, m) => a + m.expected, 0), paid = rows.filter(r => r.status === "Paid").reduce((a, r) => a + Number(r.amount), 0);
            return [
                { label: "Expected (Term 1)", value: money(expected), hint: `${BILLED_MONTHS} months tuition + exam fee` },
                { label: "Collected", value: money(paid), hint: `${rows.filter(r => r.status === "Paid").length} receipts`, tone: "teal" },
                { label: "Outstanding", value: money(active.reduce((a, m) => a + m.balance, 0)), hint: `${active.filter(m => m.balance > 0).length} students`, tone: "secondary" },
                { label: "Collection Rate", value: `${(paid / Math.max(1, expected) * 100).toFixed(1)}%`, tone: "info" },
            ];
        },
    },
    {
        key: "feeStructure", path: "/finance/structure", group: "finance", title: "Fee Structure", singular: "Fee Item", description: "Fees charged per level and academic year.",
        idMode: "auto", idPrefix: "FEE-", idLabel: "Fee ID", primary: "name",
        fields: [
            { key: "name", label: "Fee Name", required: true, placeholder: "e.g. Tuition Fee" },
            { key: "level", label: "Level", required: true, type: "select", choices: choice.levels, filter: true },
            year,
            { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
            { key: "frequency", label: "Frequency", required: true, type: "select", options: ["Monthly", "Termly", "Yearly", "One-time"], default: "Monthly" },
            { key: "required", label: "Mandatory", type: "select", options: ["Yes", "No"], default: "Yes" },
            status(),
        ],
        validate: (row, db, editingId) => unique(db, "feeStructure", row, editingId, ["name", "level", "academicYear"], "This fee already exists for that level and year."),
    },

    /* --------------------------------- Library ------------------------------- */
    {
        key: "books", path: "/library/books", group: "library", title: "Library Books", singular: "Book", description: "The school library catalogue and copies.",
        idMode: "auto", idPrefix: "BK-", idLabel: "Book ID", primary: "title",
        fields: [
            { key: "title", label: "Book Title", required: true },
            { key: "author", label: "Author", required: true },
            { key: "isbn", label: "ISBN" },
            { key: "category", label: "Category", type: "select", options: ["Science", "Mathematics", "Languages", "History", "Technology", "Islamic Studies", "Fiction", "Other"], filter: true },
            { key: "publisher", label: "Publisher", list: false },
            { key: "copies", label: "Total Copies", type: "number", min: 0, default: "1" },
            { key: "shelf", label: "Shelf Number" },
            status(["Available", "Unavailable"]),
        ],
        extraColumns: db => [{ key: "out", header: "Issued", align: "center", value: r => db.bookIssues.filter(i => i.bookId === r.id && i.status !== "Returned").length }],
    },
    {
        key: "bookIssues", path: "/library/issues", group: "library", title: "Book Issues & Returns", singular: "Book Issue", description: "Borrowed books, due dates and returns.",
        idMode: "auto", idPrefix: "ISS-", idLabel: "Issue ID",
        fields: [
            { key: "bookId", label: "Book", required: true, type: "select", choices: choice.books },
            { key: "memberId", label: "Member", required: true, type: "select", choices: choice.members },
            { key: "issueDate", label: "Issue Date", required: true, type: "date", default: () => todayIso() },
            { key: "dueDate", label: "Due Date", required: true, type: "date" },
            { key: "returnDate", label: "Return Date", type: "date" },
            status(["Issued", "Returned", "Overdue"], true),
        ],
        validate: (row, db, editingId) => {
            const errors = endAfterStart("issueDate", "dueDate", "Due date")(row);
            const book = db.books.find(b => b.id === row.bookId);
            const out = db.bookIssues.filter(i => i.id !== editingId && i.bookId === row.bookId && i.status !== "Returned").length;
            if (book && row.status !== "Returned" && out >= Number(book.copies)) errors.push(`All ${book.copies} copies of "${book.title}" are issued.`);
            return errors;
        },
    },
    {
        key: "libraryMembers", path: "/library/members", group: "library", title: "Library Members", singular: "Member", description: "Students and staff registered with the library.",
        idMode: "auto", idPrefix: "LM-", idLabel: "Membership No",
        fields: [
            { key: "personId", label: "Student / Staff", required: true, type: "select", choices: choice.people },
            { key: "memberType", label: "Member Type", required: true, type: "select", options: ["Student", "Staff"], filter: true },
            { key: "startDate", label: "Start Date", type: "date", default: () => todayIso() },
            { key: "expiryDate", label: "Expiry Date", type: "date" },
            status(),
        ],
        validate: (row, db, editingId) => unique(db, "libraryMembers", row, editingId, ["personId"], "This person is already a library member."),
    },

    /* -------------------------------- Transport ------------------------------ */
    {
        key: "vehicles", path: "/transport/vehicles", group: "transport", title: "Vehicles", singular: "Vehicle", description: "School buses and vans with their drivers.",
        idMode: "auto", idPrefix: "BUS-", idLabel: "Vehicle ID", primary: "name",
        fields: [
            { key: "name", label: "Vehicle Name", required: true },
            { key: "registration", label: "Registration Number", required: true },
            { key: "model", label: "Model" },
            { key: "capacity", label: "Capacity", type: "number", min: 1 },
            { key: "driverId", label: "Driver", type: "select", choices: choice.drivers },
            { key: "insuranceExpiry", label: "Insurance Expiry", type: "date" },
            status(["Active", "Maintenance", "Inactive"], true),
        ],
    },
    {
        key: "routes", path: "/transport/routes", group: "transport", title: "Routes", singular: "Route", description: "Pick-up routes, vehicles and monthly fees.",
        idMode: "auto", idPrefix: "RT-", idLabel: "Route ID", primary: "name",
        fields: [
            { key: "name", label: "Route Name", required: true },
            { key: "vehicleId", label: "Vehicle", type: "select", choices: choice.vehicles },
            { key: "startPoint", label: "Starting Point", type: "select", options: DISTRICTS },
            { key: "endPoint", label: "Ending Point", default: "School Campus" },
            { key: "stops", label: "Number of Stops", type: "number", min: 1 },
            { key: "monthlyFee", label: "Monthly Fee", type: "money", min: 0 },
            status(),
        ],
    },
    {
        key: "drivers", path: "/transport/drivers", group: "transport", title: "Drivers", singular: "Driver", description: "Driver profiles and licences.",
        idMode: "auto", idPrefix: "DRV-", idLabel: "Driver ID", primary: "name",
        fields: [
            { key: "name", label: "Driver Name", required: true },
            { key: "phone", label: "Phone Number", required: true },
            { key: "licenseNo", label: "License Number", required: true },
            { key: "licenseExpiry", label: "License Expiry", type: "date" },
            { key: "address", label: "Address" },
            status(),
        ],
    },

    /* ------------------------------ Communication ---------------------------- */
    {
        key: "announcements", path: "/communication/announcements", group: "communication", title: "Announcements", singular: "Announcement", description: "Notices for students, parents and staff.",
        idMode: "auto", idPrefix: "ANN-", idLabel: "ID", primary: "title",
        fields: [
            { key: "title", label: "Title", required: true },
            { key: "audience", label: "Audience", required: true, type: "select", options: ["All", "Students", "Parents", "Staff"], filter: true },
            { key: "publishDate", label: "Publish Date", required: true, type: "date", default: () => todayIso() },
            { key: "expiryDate", label: "Expiry Date", type: "date" },
            { key: "priority", label: "Priority", type: "select", options: ["High", "Normal", "Low"], default: "Normal" },
            status(["Published", "Draft", "Expired"], true),
            { key: "message", label: "Message", type: "textarea", full: true },
        ],
        validate: endAfterStart("publishDate", "expiryDate", "Expiry date"),
    },
    {
        key: "events", path: "/communication/events", group: "communication", title: "Events", singular: "Event", description: "School activities, meetings and important dates.",
        idMode: "auto", idPrefix: "EVT-", idLabel: "ID", primary: "title",
        fields: [
            { key: "title", label: "Event Title", required: true },
            { key: "date", label: "Event Date", required: true, type: "date" },
            { key: "startTime", label: "Start Time", type: "time" },
            { key: "endTime", label: "End Time", type: "time" },
            { key: "venue", label: "Venue" },
            { key: "audience", label: "Audience", type: "select", options: ["All", "Students", "Parents", "Staff"] },
            status(["Upcoming", "Completed", "Cancelled"], true),
            { key: "description", label: "Description", type: "textarea", full: true },
        ],
        validate: endAfterStart("startTime", "endTime", "End time"),
    },
    {
        key: "messages", path: "/communication/messages", group: "communication", title: "Messages", singular: "Message", description: "SMS and email messages to groups and classes.",
        idMode: "auto", idPrefix: "MSG-", idLabel: "ID", primary: "subject",
        fields: [
            { key: "recipients", label: "Recipients", required: true, type: "select", choices: db => [...["All", "Parents", "Students", "Staff"].map(v => ({ value: v, label: v })), ...db.classes.map(c => ({ value: `Class ${c.name}`, label: `Parents of ${c.name}` }))], filter: true },
            { key: "subject", label: "Subject", required: true },
            { key: "channel", label: "Delivery Channel", required: true, type: "select", options: ["SMS", "Email"], default: "SMS" },
            { key: "scheduleDate", label: "Send Date", type: "date", default: () => todayIso() },
            status(["Sent", "Scheduled", "Draft"], true),
            { key: "message", label: "Message", required: true, type: "textarea", full: true },
        ],
    },
];

export const entityForPath = (path: string) => ENTITIES.find(e => e.path === path);
export { personName, money as formatMoney };
