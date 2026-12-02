/* Academics menu: Academic Years, Terms, Levels, Classes, Subjects, Rooms, Shifts (tables academic_years, terms, levels, classes, subjects, rooms, shifts). */
import { codeFromName, subjectCode } from "../numbering";
import { ACADEMIC_YEAR, db as schoolDb, Rec } from "../schoolData";
import { choice, count, endAfterStart, status, unique } from "./helpers";
import { PATHS } from "./groups";
import type { EntityConfig } from "./types";

const yearOf = (row: Rec) => `${String(row.startDate).slice(0, 4)}/${String(row.endDate).slice(2, 4)}`;

export const academicYearsModule: EntityConfig = {
    key: "academicYears", path: PATHS.academicYears, group: "academics", title: "Academic Years", singular: "Academic Year",
    description: "Academic years, their dates and which one is current.",
    // the year label (e.g. 2027/28) is built from the start and end dates
    idMode: "auto", idLabel: "Academic Year", primary: "id",
    idGenerator: row => yearOf(row),
    fields: [
        { key: "name", label: "Name", required: true, placeholder: "e.g. 2026/2027" },
        { key: "startDate", label: "Start Date", required: true, type: "date", placeholder: "Select start date" },
        { key: "endDate", label: "End Date", required: true, type: "date", placeholder: "Select end date" },
        { key: "isCurrent", label: "Current Academic Year", required: true, type: "select", options: ["Yes", "No"], default: "No" },
    ],
    validate: (row, db, editingId) => [
        ...(!editingId && db.academicYears.some(y => y.id === yearOf(row)) ? [`Academic year ${yearOf(row)} already exists`] : []),
        ...endAfterStart("startDate", "endDate", "End date")(row),
        ...(row.isCurrent === "Yes" && db.academicYears.some(y => y.id !== editingId && y.isCurrent === "Yes") ? ["Only one academic year can be current. Change the current year first."] : []),
    ],
    extraColumns: db => [{ key: "classes", header: "Enrollments", align: "center", value: r => db.enrollments.filter(e => e.academicYear === r.id).length }],
    deleteGuard: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        return db.enrollments.some(e => ids.has(String(e.academicYear))) ? "Students are enrolled in this academic year. Remove their enrollments first." : null;
    },
};

export const termsModule: EntityConfig = {
    key: "terms", path: PATHS.terms, group: "academics", title: "Terms", singular: "Term", description: "Terms belonging to each academic year.",
    idMode: "auto", idPrefix: "TRM-", idLabel: "Term ID", primary: "name",
    fields: [
        { key: "academicYear", label: "Academic Year", required: true, type: "select", choices: choice.years, filter: true },
        { key: "name", label: "Term Name", required: true, placeholder: "e.g. Term 1" },
        { key: "startDate", label: "Start Date", required: true, type: "date" },
        { key: "endDate", label: "End Date", required: true, type: "date" },
        { key: "isCurrent", label: "Current Term", required: true, type: "select", options: ["Yes", "No"], default: "No" },
    ],
    validate: (row, db, editingId) => [
        ...endAfterStart("startDate", "endDate", "End date")(row),
        ...unique(db, "terms", row, editingId, ["academicYear", "name"], "This term already exists for the academic year."),
        ...(row.isCurrent === "Yes" && db.terms.some(t => t.id !== editingId && t.academicYear === row.academicYear && t.isCurrent === "Yes")
            ? ["Only one term can be current in an academic year."] : []),
    ],
    deleteGuard: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        return db.exams.some(e => ids.has(e.term)) ? "Exams belong to this term. Move or delete those exams first." : null;
    },
};

export const levelsModule: EntityConfig = {
    key: "levels", path: PATHS.levels, group: "academics", title: "Levels", singular: "Level", description: "Grade levels used to organise classes, subjects and fees.",
    idMode: "auto", idPrefix: "LVL-", idSize: 2, idLabel: "Level ID", primary: "name",
    fields: [
        { key: "name", label: "Level Name", required: true, placeholder: "e.g. Grade 6" },
        { key: "code", label: "Level Code", generated: true },
        { key: "stage", label: "Stage", required: true, type: "select", choices: choice.stages, filter: true },
        { key: "order", label: "Display Order", type: "number", min: 1, placeholder: "e.g. 6" },
        status(),
    ],
    extraColumns: db => [{ key: "classes", header: "Classes", align: "center", value: r => db.classes.filter(c => c.level === r.name).length }],
    validate: (row, db, editingId) => {
        if (db.levels.some(l => l.id !== editingId && String(l.name).toLowerCase() === String(row.name).trim().toLowerCase())) return ["A level with this name already exists."];
        if (!row.code) row.code = codeFromName(String(row.name), db.levels.filter(l => l.id !== editingId).map(l => String(l.code || "")));
        return [];
    },
    deleteGuard: (rows, db) => {
        const names = new Set(rows.map(r => String(r.name)));
        return db.classes.some(c => names.has(c.level)) ? "Classes use this level. Move or delete those classes first." : null;
    },
};

export const stagesModule: EntityConfig = {
    key: "stages", path: PATHS.stages, group: "academics", title: "Stages", singular: "Stage", description: "School stages that group levels for shared fees and reporting.",
    idMode: "auto", idPrefix: "STG-", idSize: 2, idLabel: "Stage ID", primary: "name",
    compactForm: true,
    fields: [
        { key: "name", label: "Stage Name", required: true, placeholder: "e.g. Primary", full: true },
        { key: "order", label: "Display Order", type: "number", min: 0, default: "0", full: true, placeholder: "e.g. 1" },
        { ...status(), full: true },
    ],
    extraColumns: db => [{ key: "levels", header: "Levels", align: "center", value: r => db.levels.filter(l => l.stage === r.name).length }],
    validate: (row, db, editingId) => {
        if (!row.code) row.code = codeFromName(String(row.name), db.stages.filter(s => s.id !== editingId).map(s => String(s.code || "")));
        return unique(db, "stages", row, editingId, ["name"], "A stage with this name already exists.");
    },
    deleteGuard: (rows, db) => {
        const names = new Set(rows.map(r => String(r.name)));
        return db.levels.some(l => names.has(String(l.stage))) ? "Levels use this stage. Move those levels first." : null;
    },
};

const studentsIn = (db: Parameters<NonNullable<EntityConfig["extraColumns"]>>[0], classId: string) => db.students.filter(s => s.classId === classId && s.status === "Active").length;

export const classesModule: EntityConfig = {
    key: "classes", path: PATHS.classes, group: "academics", title: "Classes", singular: "Class", description: "Permanent class registration with level, section, room and shift.",
    // class code = level code + section (e.g. G8 + C = G8C), generated on save
    idMode: "auto", idLabel: "Class Code", primary: "name",
    idGenerator: (row, taken) => {
        const level = schoolDb.levels.find(l => l.name === row.level);
        const stem = `${String(level?.code || codeFromName(String(row.level), [])).toUpperCase()}${String(row.section).toUpperCase()}`;
        let id = stem, i = 2;
        while (taken.includes(id)) id = `${stem}${i++}`;
        return id;
    },
    fields: [
        { key: "shift", label: "Shift", required: true, type: "select", choices: choice.shifts, filter: true },
        { key: "level", label: "Level", required: true, type: "select", choices: choice.levels, filter: true },
        { key: "section", label: "Section", required: true, placeholder: "e.g. A" },
        { key: "name", label: "Class", placeholder: "Defaults to Level - Section" },
        { key: "room", label: "Room", required: true, type: "select", choices: choice.rooms },
        { key: "order", label: "Display Order", type: "number", min: 0, default: "0", placeholder: "e.g. 1" },
        { ...status(), generated: true },
    ],
    extraColumns: db => [{
        key: "students", header: "Students", value: r => studentsIn(db, r.id),
        render: r => {
            const n = studentsIn(db, r.id);
            return <div className="capacity-cell"><span><b>{n}</b> / {r.capacity}</span><i><em style={{ width: `${Math.min(100, n / Math.max(1, Number(r.capacity)) * 100)}%` }}/></i></div>;
        },
    }],
    validate: (row, db, editingId) => {
        row.section = String(row.section).trim().toUpperCase();
        if (!row.name) row.name = `${row.level} - ${row.section}`;
        return db.classes.some(c => c.id !== editingId && c.level === row.level && String(c.section).toUpperCase() === row.section)
            ? [`${row.level} already has section ${row.section}.`] : [];
    },
    deleteGuard: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        const n = db.students.filter(s => ids.has(s.classId)).length;
        return n ? `${count(n, "student is", "students are")} assigned to ${rows.length === 1 ? "this class" : "these classes"}. Reassign them first.` : null;
    },
};

export const subjectsModule: EntityConfig = {
    key: "subjects", path: PATHS.subjects, group: "academics", title: "Subjects", singular: "Subject", description: "Subjects taught at the school and their weekly periods.",
    idMode: "auto", idPrefix: "SUB-", idLabel: "Subject ID", primary: "name",
    fields: [
        { key: "name", label: "Subject Name", required: true, placeholder: "e.g. Mathematics" },
        { key: "code", label: "Subject Code", generated: true },
        { key: "category", label: "Category", type: "select", options: ["Core", "Elective"], filter: true },
        { key: "type", label: "Teaching Type", type: "select", options: ["Theory", "Practical", "Both"], default: "Theory", filter: true },
        { key: "periods", label: "Weekly Periods", type: "number", min: 1, max: 10, default: "3", placeholder: "e.g. 4" },
        status(),
    ],
    extraColumns: db => [{ key: "teachers", header: "Teachers", align: "center", value: r => db.teachers.filter(t => t.subject === r.name).length }],
    validate: (row, db, editingId) => {
        if (!row.code) row.code = subjectCode(String(row.name), db.subjects.filter(x => x.id !== editingId).map(x => String(x.code || "")));
        return unique(db, "subjects", row, editingId, ["name"], "A subject with this name already exists.");
    },
};

export const roomsModule: EntityConfig = {
    key: "rooms", path: PATHS.rooms, group: "academics", title: "Rooms", singular: "Room", description: "Classrooms, laboratories and halls used by classes, the timetable and exams.",
    idMode: "auto", idPrefix: "RM-", idLabel: "Room ID", primary: "name",
    fields: [
        { key: "name", label: "Room Name", required: true, placeholder: "e.g. Room 101" },
        { key: "type", label: "Room Type", required: true, type: "select", options: ["Classroom", "Laboratory", "Library", "Hall"], default: "Classroom" },
        { key: "capacity", label: "Capacity", type: "number", min: 1, max: 2000, placeholder: "e.g. 40" },
        status(["Available", "Maintenance", "Inactive"]),
        { key: "notes", label: "Notes", type: "textarea", full: true, placeholder: "e.g. Projector and 40 desks" },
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
};

export const shiftsModule: EntityConfig = {
    key: "shifts", path: PATHS.shifts, group: "academics", title: "Shifts", singular: "Shift", description: "School shifts with their start and end times.",
    idMode: "auto", idPrefix: "SH-", idSize: 2, idLabel: "Shift ID", primary: "name",
    fields: [
        { key: "name", label: "Shift Name", required: true, placeholder: "e.g. Morning" },
        { key: "startTime", label: "Start Time", required: true, type: "time", placeholder: "07:30" },
        { key: "endTime", label: "End Time", required: true, type: "time", placeholder: "12:30" },
        status(),
    ],
    extraColumns: db => [{ key: "classes", header: "Classes", align: "center", value: r => db.classes.filter(c => c.shift === r.name).length }],
    validate: endAfterStart("startTime", "endTime", "End time"),
};

export const periodsModule: EntityConfig = {
    key: "periods", path: PATHS.periods, group: "academics", title: "Periods", singular: "Period", description: "Period numbers and times used by timetable and attendance.",
    idMode: "auto", idLabel: "Period ID", primary: "name",
    fields: [
        { key: "shift", label: "Shift", required: true, type: "select", choices: choice.shifts, filter: true },
        { key: "name", label: "Name", required: true, placeholder: "e.g. Period 1" }, { key: "number", label: "Period Number", required: true, type: "number", min: 1, max: 30, placeholder: "e.g. 1" },
        { key: "startTime", label: "Start Time", required: true, type: "time" }, { key: "endTime", label: "End Time", required: true, type: "time" },
        { key: "type", label: "Type", required: true, type: "select", options: ["Lesson", "Break"], default: "Lesson", filter: true }, status(),
    ],
    validate: (row, db, editingId) => [...endAfterStart("startTime", "endTime", "End time")(row), ...unique(db, "periods", row, editingId, ["number"], "This period number already exists."), ...unique(db, "periods", row, editingId, ["name"], "This period name already exists.")],
};

export const ACADEMIC_MODULES = [academicYearsModule, termsModule, stagesModule, levelsModule, classesModule, subjectsModule, roomsModule, shiftsModule, periodsModule];
