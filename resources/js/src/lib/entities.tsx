// Declarative definitions for every record-based module. One field list drives the form (with
// dropdowns bound to other collections), the datatable columns, filters, import and export.
import { codeFromName, generateRef, RefKind, subjectCode } from "./numbering";
import { ReactNode } from "react";
import type { Choice } from "../components/SearchSelect";
import type { Column } from "../components/DataTable";
import {
    ACADEMIC_YEAR, BILLED_MONTHS, CollectionKey, Collections, collectionApi, db as schoolDb, DISTRICTS, isRemote, Rec, reloadCollection, studentMetrics, todayIso,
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
    /** Dropdown fields are filters automatically; set false to leave one out of the filter bar. */
    filter?: boolean;
    aliases?: string[];
    /** Choices shown only in the form dropdown; the table and filters keep using `choices`. */
    formChoices?: (db: Db) => Choice[];
    /** Filled in by the system (e.g. a code); shown in the table but not in the form. */
    generated?: boolean;
    /** Cannot be changed once saved (shown read-only when editing), with the reason. */
    lockOnEdit?: string;
};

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
    validate?: (row: Row, db: Db, editingId: string | null) => string[];
    /** Builds the id of a new record (reference numbers from Settings → Numbering & References). */
    idGenerator?: (row: Row, taken: string[]) => string;
    afterSave?: (row: Row, db: Db) => void;
    deleteGuard?: (rows: Row[], db: Db) => string | null;
    deleteNote?: (rows: Row[], db: Db) => string;
    afterDelete?: (ids: Set<string>, db: Db) => void;
    hasDetails?: boolean;
    /** Date field offered as a From / To range in the filter bar. */
    dateFilter?: string;
};

/* --------------------------------- Choices -------------------------------- */

const byName = (rows: Rec[]) => rows.map(r => ({ value: String(r.name), label: String(r.name) }));
export const choice = {
    years: (db: Db) => db.academicYears.map(y => ({ value: y.id, label: y.id, hint: String(y.status) })),
    terms: (db: Db) => db.terms.map(t => ({ value: t.id, label: String(t.name), hint: String(t.academicYear) })),
    classes: (db: Db) => db.classes.map(c => ({ value: c.id, label: c.name, hint: c.id })),
    // people are picked as "Name--phone" on one line; tables still show just the name
    students: (db: Db) => db.students.map(s => ({ value: s.id, label: s.name, pick: `${s.name}--${localPhone(s.phone)}`, hint: `${s.id} ${db.classes.find(c => c.id === s.classId)?.name || s.classId}` })),
    parents: (db: Db) => db.parents.map(p => ({ value: p.id, label: String(p.name), pick: `${p.name}--${localPhone(p.phone)}`, hint: `${p.id} ${p.altPhone || ""}` })),
    addresses: (db: Db) => db.addresses.map(a => ({ value: a.id, label: addressLabel(a), hint: String(a.id) })),
    /** Payment form: name--phone--balance (e.g. "Khadija Nur--612004100--$130"), so the cashier sees what is owed before choosing. */
    payers: (db: Db) => db.students.filter(s => s.status === "Active").map(s => { const balance = studentMetrics(s).balance; return { value: s.id, label: `${s.name}--${localPhone(s.phone)}--$${Number(balance.toFixed(2))}` }; }),
    teachers: (db: Db) => db.teachers.map(t => ({ value: t.id, label: t.name, pick: `${t.name}--${localPhone(t.phone)}`, hint: `${t.id} ${t.subject}` })),
    employees: (db: Db) => [...db.teachers.map(t => ({ value: t.id, label: t.name, pick: `${t.name}--${localPhone(t.phone)}`, hint: `${t.id} Teacher ${t.subject}` })), ...db.staff.map(s => ({ value: s.id, label: String(s.name), pick: `${s.name}--${localPhone(s.phone)}`, hint: `${s.id} ${s.designation}` }))],
    people: (db: Db) => [...choice.students(db), ...choice.employees(db)],
    subjects: (db: Db) => byName(db.subjects),
    levels: (db: Db) => byName(db.levels),
    departments: (db: Db) => byName(db.departments),
    shifts: (db: Db) => byName(db.shifts),
    rooms: (db: Db) => db.rooms.map(r => ({ value: String(r.name), label: String(r.name), hint: String(r.type) })),
    exams: (db: Db) => db.exams.map(e => ({ value: e.id, label: e.name, hint: e.id })),
    charges: (db: Db) => db.expenseCharges.map(c => ({ value: c.id, label: String(c.name), hint: String(c.category) })),
    expenses: (db: Db) => db.expenses.map(e => ({ value: e.id, label: String(e.title), hint: `$${e.amount}` })),
    feeTypes: (db: Db) => [...new Set(db.feeStructure.map(f => String(f.name)))].map(n => ({ value: n, label: n })),
};

/** Reference number from Settings → Numbering & References, dated by one of the record's fields. */
const ref = (kind: RefKind, dateKey?: string, month = false) => (row: Row, taken: string[]) => generateRef(kind, taken, dateKey ? (month ? `${row[dateKey] || ""}-01` : String(row[dateKey] || "")) || undefined : undefined);
/** "Area, Village, District" for an address record. */
export const addressLabel = (a: Rec) => [a.area, a.village, a.district].filter(Boolean).join(", ") || String(a.id);
/** Local phone number without the country code or spaces: "+252 61 200 4100" → "612004100". */
const localPhone = (phone: unknown) => String(phone || "").replace(/\D/g, "").replace(/^252/, "") || "—";
const status = (options = ["Active", "Inactive"]): Field => ({ key: "status", label: "Status", type: "select", options, default: options[0] });
const year: Field = { key: "academicYear", label: "Academic Year", required: true, type: "select", choices: choice.years, default: ACADEMIC_YEAR, filter: true };
const genders = ["Male", "Female"];
/** A saved payment is already spread over the student's charges: it is corrected by cancelling it and recording a new one. */
const PAYMENT_LOCK = "A saved payment cannot be changed. Set its status to Cancelled and record a new payment.";
const methods = ["Cash", "EVC Plus", "Bank Transfer"];
const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const endAfterStart = (startKey: string, endKey: string, label: string) => (row: Row) => row[startKey] && row[endKey] && String(row[endKey]) < String(row[startKey]) ? [`${label} must be after the start`] : [];
const unique = (db: Db, key: CollectionKey, row: Row, editingId: string | null, keys: string[], message: string) =>
    (db[key] as Rec[]).some(r => r.id !== editingId && keys.every(k => String(r[k]) === String(row[k]))) ? [message] : [];
const personName = (db: Db, id: string) => choice.people(db).find(p => p.value === id)?.label || id;

/* ---------------------------------- Groups -------------------------------- */

export const GROUPS: Record<string, { label: string; path: string }[]> = {
    students: [{ label: "Students", path: "/students" }, { label: "Parents", path: "/students/parents" }, { label: "Addresses", path: "/students/addresses" }, { label: "Shifts", path: "/students/shifts" }],
    academics: [{ label: "Academic Years", path: "/academics" }, { label: "Terms", path: "/academics/terms" }, { label: "Levels", path: "/academics/levels" }, { label: "Classes", path: "/academics/classes" }, { label: "Subjects", path: "/academics/subjects" }, { label: "Rooms", path: "/academics/rooms" }],
    classBases: [{ label: "Student Classes", path: "/class-bases/student-classes" }, { label: "Subject Classes", path: "/class-bases/subject-classes" }],
    staff: [{ label: "Teachers", path: "/teachers" }, { label: "Staff", path: "/staff" }, { label: "Payroll", path: "/payroll" }],
    attendance: [{ label: "Student Attendance", path: "/attendance/students" }, { label: "Staff Attendance", path: "/attendance/staff" }, { label: "Leave Requests", path: "/attendance/leaves" }],
    exams: [{ label: "Exams", path: "/exams" }, { label: "Schedules & Invigilators", path: "/exams/schedules" }, { label: "Exam Attendance", path: "/exams/attendance" }, { label: "Results & Report Cards", path: "/exams/results" }, { label: "Certificates", path: "/exams/certificates" }],
    expenses: [{ label: "Expenses", path: "/expenses" }, { label: "Expense Categories", path: "/expenses/charges" }, { label: "Expense Payments", path: "/expenses/payments" }],
    finance: [{ label: "Fee Structure", path: "/finance/structure" }, { label: "Student Charges", path: "/finance/charges" }, { label: "Receipts", path: "/finance/fees" }],
};

/* ---------------------------------- Modules ------------------------------- */

export const ENTITIES: EntityConfig[] = [
    /* ------------------------------- Students ------------------------------- */
    {
        dateFilter: "admissionDate", key: "students", path: "/students", group: "students", title: "Students", singular: "Student", description: "Manage student profiles, enrollment, guardians and class placement.",
        idMode: "auto", idPrefix: "STU-2026-", idGenerator: ref("Student", "admissionDate"), idLabel: "Admission No", person: { nameKey: "name" }, hasDetails: true,
        fields: [
            { key: "name", label: "Full Name", required: true, aliases: ["student name", "name"] },
            { key: "phone", label: "Phone", aliases: ["phone", "mobile"] },
            { key: "gender", label: "Gender", required: true, type: "select", options: genders, filter: true },
            { key: "dob", label: "Date of Birth", type: "date", aliases: ["dob", "birth date"] },
            { key: "pob", label: "Place of Birth", aliases: ["pob", "birth place"] },
            { key: "bloodGroup", label: "Blood Group" },
            { key: "parentId", label: "Parent", required: true, type: "select", choices: choice.parents, filter: false, aliases: ["parent", "guardian"] },
            { key: "addressId", label: "Address", required: true, type: "select", choices: choice.addresses, filter: false, aliases: ["address"] },
            { key: "admissionDate", label: "Admission Date", type: "date", default: () => todayIso() },
            { key: "motherName", label: "Mother Name" },
            { key: "motherPhone", label: "Mother Phone" },
            { key: "busFee", label: "Bus Fee", type: "money", min: 0, default: "0" },
            { key: "level", label: "Level", required: true, type: "select", choices: choice.levels, filter: true, aliases: ["level", "grade"] },
            { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, filter: true, aliases: ["class name", "class code"] },
            status(["Active", "Inactive", "Graduated"]),
        ],
        // the class must be in the chosen level; guardian name and address text are kept for reports
        validate: (row, db) => {
            const cls = db.classes.find(c => c.id === row.classId);
            if (cls && row.level && cls.level !== row.level) return [`${cls.name} is not in ${row.level}. Choose a ${row.level} class.`];
            const parent = db.parents.find(p => p.id === row.parentId);
            if (parent) { row.guardian = String(parent.name); row.guardianPhone = String(parent.phone); }
            const address = db.addresses.find(a => a.id === row.addressId);
            if (address) row.address = addressLabel(address);
            return [];
        },
        afterSave: (row, db) => {
            // database: the server keeps the enrollment in step with the student's class
            if (isRemote("enrollments")) { void reloadCollection("enrollments"); return; }
            // keep the current-year enrollment in step with the student's class
            const existing = db.enrollments.find(e => e.studentId === row.id && e.academicYear === ACADEMIC_YEAR);
            const api = collectionApi("enrollments");
            if (existing) { if (existing.classId !== row.classId || existing.status !== row.status) api.update({ ...existing, classId: String(row.classId), status: String(row.status) }); }
            else api.add({ id: `ENR-${String(row.id).slice(-3)}-${Date.now().toString(36).slice(-3)}`, academicYear: ACADEMIC_YEAR, studentId: row.id, classId: String(row.classId), rollNo: db.enrollments.filter(e => e.classId === row.classId && e.academicYear === ACADEMIC_YEAR).length + 1, status: String(row.status) });
        },
        deleteNote: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.results.filter(r => ids.has(r.studentId)).length; return n ? `${n} exam marks and their attendance records will also be removed.` : ""; },
        afterDelete: (ids, db) => {
            if (isRemote("results")) return;   // the database keeps a deleted student's history
            collectionApi("results").replaceAll(db.results.filter(r => !ids.has(r.studentId)));
            collectionApi("attendance").replaceAll(db.attendance.filter(r => !ids.has(r.studentId)));
            collectionApi("enrollments").replaceAll(db.enrollments.filter(r => !ids.has(String(r.studentId))));
        },
    },
    {
        key: "parents", path: "/students/parents", group: "students", title: "Parents & Guardians", singular: "Parent", description: "Parents and guardians; brothers and sisters share one parent.",
        idMode: "auto", idPrefix: "PAR-", idSize: 4, idLabel: "Parent ID", primary: "name",
        fields: [
            { key: "name", label: "Parent Name", required: true },
            { key: "phone", label: "Phone", required: true },
            { key: "altPhone", label: "Alternative Phone" },
            { key: "state", label: "State", type: "select", options: ["Active", "Inactive"], default: "Active" },
        ],
        extraColumns: db => [{ key: "children", header: "Children", value: r => db.students.filter(s => s.parentId === r.id).map(s => s.name).join(", ") || "—" }],
        validate: (row, db, editingId) => {
            const phone = String(row.phone).replace(/\D/g, "").slice(-9);
            return db.parents.some(p => p.id !== editingId && String(p.phone).replace(/\D/g, "").slice(-9) === phone) ? ["Another parent already has this phone number."] : [];
        },
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.students.filter(s => ids.has(String(s.parentId))).length; return n ? `${n} student${n === 1 ? " is" : "s are"} linked to this parent. Choose another parent for them first.` : null; },
    },
    {
        key: "addresses", path: "/students/addresses", group: "students", title: "Addresses", singular: "Address", description: "Home locations by district, village and area.",
        idMode: "auto", idPrefix: "ADR-", idSize: 4, idLabel: "Address ID",
        fields: [
            { key: "district", label: "District", required: true, type: "select", options: DISTRICTS, filter: true },
            { key: "village", label: "Village", required: true },
            { key: "area", label: "Area", required: true },
            { key: "line1", label: "Address Line 1" },
            { key: "line2", label: "Address Line 2" },
            { key: "city", label: "City" },
            { key: "region", label: "Region / State" },
            { key: "country", label: "Country", default: "Somalia" },
            { key: "postalCode", label: "Postal Code" },
        ],
        extraColumns: db => [{ key: "students", header: "Students", align: "center", value: r => db.students.filter(s => s.addressId === r.id).length }],
        validate: (row, db, editingId) => db.addresses.some(a => a.id !== editingId && [a.district, a.village, a.area].join("|").toLowerCase() === [row.district, row.village, row.area].join("|").toLowerCase()) ? ["This address already exists."] : [],
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.students.filter(s => ids.has(String(s.addressId))).length; return n ? `${n} student${n === 1 ? " lives" : "s live"} at this address. Choose another address for them first.` : null; },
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
        key: "enrollments", path: "/class-bases/student-classes", group: "classBases", title: "Student Classes", singular: "Student Class", description: "Assign students to a class for each academic year.",
        idMode: "auto", idPrefix: "ENR-", idLabel: "Enrollment ID",
        fields: [
            year,
            { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
            { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, filter: true },
            { key: "rollNo", label: "Roll Number", type: "number", min: 1 },
            status(["Active", "Promoted", "Transferred", "Graduated", "Inactive"]),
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
            if (isRemote("students")) { void reloadCollection("students"); return; }
            if (student && student.classId !== row.classId) collectionApi("students").update({ ...student, classId: String(row.classId) });
        },
    },

    /* ------------------------------- Academics ------------------------------ */
    {
        key: "academicYears", path: "/academics", group: "academics", title: "Academic Years", singular: "Academic Year", description: "Academic years, their dates and which one is current.",
        // the year label (e.g. 2027/28) is built from the start and end dates
        idMode: "auto", idLabel: "Academic Year", primary: "id",
        idGenerator: row => `${String(row.startDate).slice(0, 4)}/${String(row.endDate).slice(2, 4)}`,
        fields: [
            { key: "name", label: "Name", required: true, placeholder: "2027/2028" },
            { key: "startDate", label: "Start Date", required: true, type: "date" },
            { key: "endDate", label: "End Date", required: true, type: "date" },
            { key: "isCurrent", label: "Current Academic Year", required: true, type: "select", options: ["Yes", "No"], default: "No" },
        ],
        validate: (row, db, editingId) => [
            ...(!editingId && db.academicYears.some(y => y.id === `${String(row.startDate).slice(0, 4)}/${String(row.endDate).slice(2, 4)}`) ? [`Academic year ${String(row.startDate).slice(0, 4)}/${String(row.endDate).slice(2, 4)} already exists`] : []),
            ...endAfterStart("startDate", "endDate", "End date")(row),
            ...(row.isCurrent === "Yes" && db.academicYears.some(y => y.id !== editingId && y.isCurrent === "Yes") ? ["Only one academic year can be current. Change the current year first."] : []),
        ],
        extraColumns: db => [{ key: "classes", header: "Enrollments", align: "center", value: r => db.enrollments.filter(e => e.academicYear === r.id).length }],
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); return db.enrollments.some(e => ids.has(String(e.academicYear))) ? "Students are enrolled in this academic year. Remove their enrollments first." : null; },
    },
    {
        key: "terms", path: "/academics/terms", group: "academics", title: "Terms", singular: "Term", description: "Terms belonging to each academic year.",
        idMode: "auto", idPrefix: "TRM-", idLabel: "Term ID", primary: "name",
        fields: [
            { key: "academicYear", label: "Academic Year", required: true, type: "select", choices: choice.years, filter: true },
            { key: "name", label: "Term Name", required: true },
            { key: "startDate", label: "Start Date", required: true, type: "date" },
            { key: "endDate", label: "End Date", required: true, type: "date" },
            { key: "isCurrent", label: "Current Term", required: true, type: "select", options: ["Yes", "No"], default: "No" },
        ],
        validate: (row, db, editingId) => [
            ...endAfterStart("startDate", "endDate", "End date")(row),
            ...unique(db, "terms", row, editingId, ["academicYear", "name"], "This term already exists for the academic year."),
            ...(row.isCurrent === "Yes" && db.terms.some(t => t.id !== editingId && t.academicYear === row.academicYear && t.isCurrent === "Yes") ? ["Only one term can be current in an academic year."] : []),
        ],
    },
    {
        key: "levels", path: "/academics/levels", group: "academics", title: "Levels", singular: "Level", description: "Grade levels used to organise classes, subjects and fees.",
        idMode: "auto", idPrefix: "LVL-", idSize: 2, idLabel: "Level ID", primary: "name",
        fields: [
            { key: "name", label: "Level Name", required: true, placeholder: "e.g. Grade 6" },
            { key: "code", label: "Level Code", generated: true },
            { key: "stage", label: "Stage", type: "select", options: ["Primary", "Intermediate", "Secondary"], filter: true },
            { key: "order", label: "Display Order", type: "number", min: 1 },
            status(),
        ],
        extraColumns: db => [{ key: "classes", header: "Classes", align: "center", value: r => db.classes.filter(c => c.level === r.name).length }],
        validate: (row, db, editingId) => {
            if (db.levels.some(l => l.id !== editingId && String(l.name).toLowerCase() === String(row.name).trim().toLowerCase())) return ["A level with this name already exists."];
            if (!row.code) row.code = codeFromName(String(row.name), db.levels.filter(l => l.id !== editingId).map(l => String(l.code || "")));
            return [];
        },
        deleteGuard: (rows, db) => { const names = new Set(rows.map(r => String(r.name))); return db.classes.some(c => names.has(c.level)) ? "Classes use this level. Move or delete those classes first." : null; },
    },
    {
        key: "classes", path: "/academics/classes", group: "academics", title: "Classes", singular: "Class", description: "Classes and sections with their room, capacity, shift and class teacher.",
        // class code = level code + section (e.g. G8 + C = G8C), generated on save
        idMode: "auto", idLabel: "Class Code", primary: "name",
        idGenerator: (row, taken) => { const level = schoolDb.levels.find(l => l.name === row.level); const stem = `${String(level?.code || codeFromName(String(row.level), [])).toUpperCase()}${String(row.section).toUpperCase()}`; let id = stem, i = 2; while (taken.includes(id)) id = `${stem}${i++}`; return id; },
        fields: [
            { key: "level", label: "Level", required: true, type: "select", choices: choice.levels, filter: true },
            { key: "section", label: "Section", required: true, placeholder: "e.g. C" },
            { key: "name", label: "Class Name", placeholder: "Defaults to Level - Section" },
            { key: "room", label: "Room", type: "select", choices: choice.rooms },
              { key: "shift", label: "Shift", type: "select", choices: choice.shifts, filter: true },
            { key: "capacity", label: "Capacity", type: "number", min: 1, max: 200, default: "35" },
            { key: "order", label: "Display Order", type: "number", min: 0, default: "0" },
            { key: "classTeacher", label: "Class Teacher", type: "select", choices: choice.teachers },
            status(),
            { key: "description", label: "Description", type: "textarea", full: true },
        ],
        extraColumns: db => [{ key: "students", header: "Students", value: r => db.students.filter(s => s.classId === r.id && s.status === "Active").length, render: r => { const n = db.students.filter(s => s.classId === r.id && s.status === "Active").length; return <div className="capacity-cell"><span><b>{n}</b> / {r.capacity}</span><i><em style={{ width: `${Math.min(100, n / Math.max(1, Number(r.capacity)) * 100)}%` }}/></i></div>; } }],
        validate: (row, db, editingId) => {
            row.section = String(row.section).trim().toUpperCase();
            if (!row.name) row.name = `${row.level} - ${row.section}`;
            return db.classes.some(c => c.id !== editingId && c.level === row.level && String(c.section).toUpperCase() === row.section) ? [`${row.level} already has section ${row.section}.`] : [];
        },
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.students.filter(s => ids.has(s.classId)).length; return n ? `${n} student${n === 1 ? " is" : "s are"} assigned to ${rows.length === 1 ? "this class" : "these classes"}. Reassign them first.` : null; },
    },
    {
        key: "subjects", path: "/academics/subjects", group: "academics", title: "Subjects", singular: "Subject", description: "Subjects taught at the school and their weekly periods.",
        idMode: "auto", idPrefix: "SUB-", idLabel: "Subject ID", primary: "name",
        fields: [
            { key: "name", label: "Subject Name", required: true },
            { key: "code", label: "Subject Code", generated: true },
            { key: "category", label: "Category", type: "select", options: ["Core", "Elective"], filter: true },
            { key: "type", label: "Teaching Type", type: "select", options: ["Theory", "Practical", "Both"], default: "Theory", filter: true },
            { key: "creditHours", label: "Credit Hours", type: "number", min: 0, default: "0" },
            { key: "periods", label: "Weekly Periods", type: "number", min: 1, max: 10, default: "3" },
            status(),
        ],
        extraColumns: db => [{ key: "teachers", header: "Teachers", align: "center", value: r => db.teachers.filter(t => t.subject === r.name).length }],
        validate: (row, db, editingId) => {
            if (!row.code) row.code = subjectCode(String(row.name), db.subjects.filter(x => x.id !== editingId).map(x => String(x.code || "")));
            return unique(db, "subjects", row, editingId, ["name"], "A subject with this name already exists.");
        },
    },
    {
        key: "subjectClasses", path: "/class-bases/subject-classes", group: "classBases", title: "Subject Classes", singular: "Subject Class", description: "Which teacher teaches each subject in each class, per academic year.",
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

    {
        key: "rooms", path: "/academics/rooms", group: "academics", title: "Rooms", singular: "Room", description: "Classrooms, laboratories and halls used by classes, the timetable and exams.",
        idMode: "auto", idPrefix: "RM-", idLabel: "Room ID", primary: "name",
        fields: [
            { key: "name", label: "Room Name", required: true, placeholder: "e.g. Room 8C" },
            { key: "type", label: "Room Type", required: true, type: "select", options: ["Classroom", "Laboratory", "Library", "Hall"], default: "Classroom" },
            { key: "capacity", label: "Capacity", type: "number", min: 1, max: 2000 },
            status(),
            { key: "notes", label: "Notes", type: "textarea", full: true },
        ],
        extraColumns: db => [
            { key: "class", header: "Home Class", value: r => db.classes.filter(c => c.room === r.name).map(c => c.name).join(", ") || "—" },
            { key: "periods", header: "Weekly Periods", align: "center", value: r => db.timetable.filter(s => s.room === r.name).length },
        ],
        validate: (row, db, editingId) => unique(db, "rooms", row, editingId, ["name"], "A room with this name already exists."),
        deleteGuard: (rows, db) => {
            const names = new Set(rows.map(r => String(r.name)));
            const classes = db.classes.filter(c => names.has(c.room)).length, periods = db.timetable.filter(s => names.has(s.room)).length;
            return classes || periods ? `This room is used by ${classes} class${classes === 1 ? "" : "es"} and ${periods} timetable periods. Move them to another room first.` : null;
        },
    },

    /* ---------------------------- Teachers & staff -------------------------- */
    {
        dateFilter: "joinDate", key: "teachers", path: "/teachers", group: "staff", title: "Teachers", singular: "Teacher", description: "Teaching staff, their subjects, departments and weekly workload.",
        idMode: "auto", idPrefix: "TCH-", idGenerator: ref("Employee", "joinDate"), idLabel: "Employee ID", person: { nameKey: "name", subKey: "email" }, hasDetails: true,
        fields: [
            { key: "name", label: "Full Name", required: true, aliases: ["teacher name", "name"] },
            { key: "gender", label: "Gender", required: true, type: "select", options: genders },
            { key: "dob", label: "Date of Birth", type: "date" },
            { key: "addressId", label: "Address", type: "select", choices: choice.addresses, filter: false },
            { key: "subject", label: "Primary Subject", required: true, type: "select", choices: choice.subjects, filter: true, aliases: ["subject"] },
            { key: "department", label: "Department", type: "select", choices: choice.departments, filter: true },
            { key: "qualification", label: "Qualification" },
            { key: "phone", label: "Phone Number", aliases: ["phone", "mobile"] },
            { key: "email", label: "Email Address", type: "email", list: false },
            { key: "joinDate", label: "Joining Date", type: "date", default: () => todayIso() },
            { key: "salary", label: "Monthly Salary", type: "money", min: 0, default: "0" },
            { key: "maxPeriods", label: "Max Periods / Week", type: "number", min: 1, max: 40, default: "28" },
            status(),
        ],
        extraColumns: db => [{ key: "load", header: "Weekly Periods", value: r => db.timetable.filter(s => s.teacherId === r.id).length, render: r => { const n = db.timetable.filter(s => s.teacherId === r.id).length; return <span className={`badge ${n > Number(r.maxPeriods) ? "badge-soft-danger" : "badge-soft-info"}`}>{n} / {r.maxPeriods}</span>; } }],
        deleteNote: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.timetable.filter(s => ids.has(s.teacherId)).length; return n ? `${n} timetable periods will become unassigned.` : ""; },
        afterDelete: (ids, db) => { if (isRemote("timetable")) void reloadCollection("timetable"); else collectionApi("timetable").replaceAll(db.timetable.filter(s => !ids.has(s.teacherId))); },
    },
    {
        dateFilter: "joinDate", key: "staff", path: "/staff", group: "staff", title: "Staff", singular: "Staff Member", description: "Administrative and support staff records.",
        idMode: "auto", idPrefix: "STF-", idGenerator: ref("Employee", "joinDate"), idLabel: "Employee ID", person: { nameKey: "name", subKey: "designation" },
        fields: [
            { key: "name", label: "Full Name", required: true },
            { key: "gender", label: "Gender", required: true, type: "select", options: genders },
            { key: "dob", label: "Date of Birth", type: "date" },
            { key: "addressId", label: "Address", type: "select", choices: choice.addresses, filter: false },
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
        idMode: "auto", idPrefix: "PAY-", idGenerator: ref("Payroll", "period", true), idLabel: "Payroll ID",
        fields: [
            { key: "employeeId", label: "Employee", required: true, type: "select", choices: choice.employees },
            { key: "period", label: "Pay Period", required: true, type: "month", filter: true, default: () => todayIso().slice(0, 7) },
            { key: "basic", label: "Basic Salary", required: true, type: "money", min: 0 },
            { key: "allowances", label: "Allowances", type: "money", min: 0, default: "0" },
            { key: "deductions", label: "Deductions", type: "money", min: 0, default: "0" },
            { key: "method", label: "Payment Method", type: "select", options: methods, default: "Bank Transfer" },
            status(["Pending", "Paid"]),
        ],
        extraColumns: () => [{ key: "net", header: "Net Salary", value: r => Number(r.basic) + Number(r.allowances || 0) - Number(r.deductions || 0), render: r => <b>{money(Number(r.basic) + Number(r.allowances || 0) - Number(r.deductions || 0))}</b> }],
        validate: (row, db, editingId) => unique(db, "payroll", row, editingId, ["employeeId", "period"], "This employee already has a payroll entry for that month."),
    },

    /* ------------------------------- Attendance ------------------------------ */
    {
        dateFilter: "startDate", key: "leaves", path: "/attendance/leaves", group: "attendance", title: "Leave Requests", singular: "Leave Request", description: "Leave applications from students and staff.",
        idMode: "auto", idPrefix: "LV-", idLabel: "Request ID",
        fields: [
            { key: "applicantId", label: "Applicant", required: true, type: "select", choices: choice.people },
            { key: "leaveType", label: "Leave Type", required: true, type: "select", options: ["Sick Leave", "Annual Leave", "Family Event", "Maternity Leave", "Other"], filter: true },
            { key: "startDate", label: "Start Date", required: true, type: "date", default: () => todayIso() },
            { key: "endDate", label: "End Date", required: true, type: "date", default: () => todayIso() },
            status(["Pending", "Approved", "Rejected"]),
            { key: "reason", label: "Reason", type: "textarea", full: true },
        ],
        extraColumns: () => [{ key: "days", header: "Days", align: "center", value: r => Math.max(1, Math.round((new Date(String(r.endDate)).getTime() - new Date(String(r.startDate)).getTime()) / 86400000) + 1) }],
        validate: endAfterStart("startDate", "endDate", "End date"),
    },

    /* ------------------------------ Examinations ----------------------------- */
    {
        key: "exams", path: "/exams", group: "exams", title: "Exams", singular: "Exam", description: "Examinations for each academic year and term, with marks settings.",
        idMode: "auto", idPrefix: "", idLabel: "Exam ID", primary: "name",
        fields: [
            { key: "name", label: "Exam Name", required: true },
            year,
            { key: "term", label: "Term", required: true, type: "select", choices: choice.terms, filter: true },
            { key: "type", label: "Exam Type", required: true, type: "select", options: ["Midterm", "Final", "Quiz", "Monthly", "Mock"], default: "Midterm", filter: true },
            { key: "startDate", label: "Start Date", type: "date" },
            { key: "endDate", label: "End Date", type: "date" },
            { key: "maxMarks", label: "Maximum Marks", type: "number", min: 1, default: "100" },
            { key: "passMarks", label: "Pass Marks", type: "number", min: 0, default: "50" },
            { key: "weight", label: "Weight Percent", type: "number", min: 0, max: 100, default: "100" },
            status(["Scheduled", "Ongoing", "Completed", "Cancelled"]),
            { key: "description", label: "Description", type: "textarea", full: true },
        ],
        extraColumns: db => [{ key: "marks", header: "Marks Entered", align: "center", value: r => db.results.filter(x => x.examId === r.id).length }],
        validate: row => [...endAfterStart("startDate", "endDate", "End date")(row), ...(Number(row.passMarks) > Number(row.maxMarks) ? ["Pass marks cannot exceed maximum marks"] : [])],
        deleteGuard: (rows, db) => { const ids = new Set(rows.map(r => r.id)); const n = db.results.filter(r => ids.has(r.examId)).length; return n ? `${n} marks are recorded for this exam. Delete them from Results first.` : null; },
    },
    {
        dateFilter: "date", key: "examSchedules", path: "/exams/schedules", group: "exams", title: "Exam Schedules", singular: "Schedule", description: "Exam papers by class and subject, with date, time, room and invigilator.",
        idMode: "auto", idPrefix: "ES-", idSize: 4, idLabel: "Schedule ID",
        fields: [
            { key: "examId", label: "Exam", required: true, type: "select", choices: choice.exams, filter: true },
            { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, filter: true },
            { key: "subject", label: "Subject", required: true, type: "select", choices: choice.subjects },
            { key: "date", label: "Exam Date", required: true, type: "date" },
            { key: "startTime", label: "Start Time", required: true, type: "time", default: "08:00" },
            { key: "endTime", label: "End Time", required: true, type: "time", default: "10:00" },
            { key: "room", label: "Room", type: "select", choices: choice.rooms, filter: false },
            { key: "invigilatorId", label: "Main Invigilator", type: "select", choices: choice.employees, filter: false },
            { key: "assistantInvigilatorId", label: "Assistant Invigilator", type: "select", choices: choice.employees, filter: false },
            status(["Scheduled", "Ongoing", "Completed", "Cancelled"]),
            { key: "notes", label: "Notes", type: "textarea", full: true },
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
    {
        dateFilter: "issueDate", key: "certificates", path: "/exams/certificates", group: "exams", title: "Certificates", singular: "Certificate", description: "Issue and track graduation, transcript, completion, transfer and character certificates.",
        idMode: "auto", idGenerator: ref("Certificate", "issueDate"), idLabel: "Certificate No", primary: "title",
        fields: [
            { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
            { key: "type", label: "Certificate Type", required: true, type: "select", options: ["Graduation", "Transcript", "Completion", "Transfer", "Character"], filter: true },
            { key: "title", label: "Title", required: true },
            year,
            { key: "classId", label: "Class", type: "select", choices: choice.classes, filter: true },
            { key: "issueDate", label: "Issue Date", required: true, type: "date", default: () => todayIso() },
            { key: "gpa", label: "GPA", type: "number", min: 0 },
            { key: "division", label: "Division" },
            status(["Issued", "Revoked", "Draft"]),
            { key: "remarks", label: "Remarks", type: "textarea", full: true },
        ],
    },

    /* --------------------------------- Expenses ------------------------------ */
    {
        dateFilter: "date", key: "expenses", path: "/expenses", group: "expenses", title: "Expenses", singular: "Expense", description: "School operating expenses by charge.",
        idMode: "auto", idPrefix: "EXP-", idSize: 4, idGenerator: ref("Expense", "date"), idLabel: "Expense ID", primary: "title",
        fields: [
            { key: "title", label: "Expense Title", required: true },
            { key: "chargeId", label: "Expense Charge", required: true, type: "select", choices: choice.charges, filter: true },
            { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
            { key: "date", label: "Expense Date", required: true, type: "date", default: () => todayIso() },
            { key: "reference", label: "Reference" },
            status(["Approved", "Pending", "Rejected"]),
            { key: "description", label: "Description", type: "textarea", full: true },
        ],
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
        dateFilter: "date", key: "expensePayments", path: "/expenses/payments", group: "expenses", title: "Expense Payments", singular: "Expense Payment", description: "Payments made against approved expenses.",
        idMode: "auto", idPrefix: "EPY-", idSize: 4, idGenerator: ref("Payment", "date"), idLabel: "Payment ID",
        fields: [
            { key: "expenseId", label: "Expense", required: true, type: "select", choices: choice.expenses },
            { key: "payee", label: "Payee", required: true },
            { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
            { key: "date", label: "Payment Date", required: true, type: "date", default: () => todayIso() },
            { key: "method", label: "Payment Method", type: "select", options: methods, filter: true },
            { key: "reference", label: "Reference" },
            status(["Paid", "Pending"]),
        ],
    },

    /* --------------------------------- Finance ------------------------------- */
    {
        dateFilter: "date", key: "feePayments", path: "/finance/fees", group: "finance", title: "Student Payments", singular: "Payment", description: "Payments received from students against their charges.",
        idMode: "auto", idPrefix: "RCPT-", idSize: 4, idGenerator: ref("Receipt", "date"), idLabel: "Receipt No",
        fields: [
            { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students, formChoices: choice.payers, lockOnEdit: PAYMENT_LOCK },
            { key: "feeType", label: "Fee Type", required: true, type: "select", choices: choice.feeTypes, filter: true, lockOnEdit: PAYMENT_LOCK },
            { key: "amount", label: "Amount", required: true, type: "money", min: 0, lockOnEdit: PAYMENT_LOCK },
            { key: "date", label: "Payment Date", required: true, type: "date", default: () => todayIso() },
            { key: "method", label: "Payment Method", required: true, type: "select", options: methods, default: "Cash", filter: true },
            { key: "reference", label: "Reference Number" },
            status(["Paid", "Cancelled"]),
        ],
        extraColumns: db => [{ key: "class", header: "Class", value: r => { const s = db.students.find(x => x.id === r.studentId); return db.classes.find(c => c.id === s?.classId)?.name || "—"; } }],
        // a payment settles charges: it can never be more than the student still owes for that fee
        validate: (row, db, editingId) => {
            if (String(row.status) === "Cancelled") return [];
            const charged = db.studentCharges.filter(c => c.studentId === row.studentId && c.feeName === row.feeType && c.status !== "Cancelled").reduce((a, c) => a + Number(c.amount) - Number(c.discount || 0) + Number(c.tax || 0), 0);
            const paid = db.feePayments.filter(p => p.id !== editingId && p.studentId === row.studentId && p.feeType === row.feeType && p.status !== "Cancelled").reduce((a, p) => a + Number(p.amount), 0);
            const due = Math.round((charged - paid) * 100) / 100;
            if (Number(row.amount) <= due + 0.001) return [];
            return [due <= 0 ? `Nothing is owed for ${row.feeType}. Charge the student first in Student Charges.` : `Only $${due.toFixed(2)} is owed for ${row.feeType}. Record the payment for that amount or less.`];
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
];

export const entityForPath = (path: string) => ENTITIES.find(e => e.path === path);
export { personName, money as formatMoney };
