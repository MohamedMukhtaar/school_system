// School data layer used by every screen. Each collection is a table in the database, loaded through the
// Laravel API (lib/remoteCollections.ts); every add / change / delete is sent to the server. Nothing is kept in the browser.
import { useSyncExternalStore } from "react";
import type { RemoteStore } from "./remote";

export type Status = "Active" | "Inactive";
export type Student = { id: string; name: string; gender: "Male" | "Female"; pob?: string; bloodGroup?: string; parentId?: string; addressId?: string; level?: string; guardianPhone?: string; classId: string; dob: string; guardian: string; phone: string; email: string; address: string; motherName?: string; motherPhone?: string; busFee?: number; admissionDate: string; status: Status | "Graduated"; photo?: string; statusReason?: string; statusDate?: string; updatedBy?: string };
export type Teacher = { id: string; name: string; gender: "Male" | "Female"; dob?: string; addressId?: string; subject: string; department: string; phone: string; email: string; qualification: string; joinDate: string; salary?: number; maxPeriods: number; status: Status; photo?: string; statusReason?: string; statusDate?: string; updatedBy?: string };
export type SchoolClass = { id: string; name: string; academicYear?: string; level: string; section: string; room: string; capacity: number; order?: number; description?: string; classTeacher: string; shift: string; status: Status };
export type Exam = {
    id: string;
    name: string;
    academicYear?: string;
    term: string;
    type: "Midterm" | "Final" | "Quiz" | "Monthly" | "Mock";
    startDate?: string;
    endDate?: string;
    maxMarks: number;
    passMarks: number;
    status: "Scheduled" | "Ongoing" | "Completed" | "Cancelled";
};
export type Result = { id: string; examId: string; studentId: string; subject: string; marks: number };
export type GradeBand = { id: string; min: number; max: number; point: number; remark: string };
export type Slot = { id: string; academicYear?: string; term?: string; classId: string; day: string; period: number; subject: string; teacherId: string; room: string; startTime?: string; endTime?: string; status?: "Active" | "Inactive"; notes?: string; type?: "lesson" | "non-teaching" };
export type Attendance = { id: string; date: string; studentId: string; classId: string; status: "Present" | "Absent" | "Late" | "Excused"; remark: string };
export type StaffAttendance = { id: string; date: string; employeeId: string; checkIn: string; checkOut: string; status: "Present" | "Absent" | "Late" | "On Leave" };
/** Generic record for the simpler modules (academic years, parents, expenses, library, …). */
export type Rec = { id: string; [key: string]: string | number | undefined };

export const ACADEMIC_YEAR = "2026/27";
export const TERMS = ["Term 1", "Term 2", "Term 3"];
export const BILLED_MONTHS = 4;
export const DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"];
export const PERIODS = [
    { label: "Period 1", time: "07:30 – 08:15" },
    { label: "Period 2", time: "08:15 – 09:00" },
    { label: "Period 3", time: "09:00 – 09:45" },
    { label: "Break", time: "09:45 – 10:05", isBreak: true },
    { label: "Period 4", time: "10:05 – 10:50" },
    { label: "Period 5", time: "10:50 – 11:35" },
    { label: "Period 6", time: "11:35 – 12:20" },
];
/** Default subjects; the live list is the "subjects" collection (see useSubjects). */
export const SUBJECTS = ["Mathematics", "English", "Somali", "Arabic", "Islamic Studies", "Science", "Social Studies", "ICT"];
export const SUBJECT_ROOMS: Record<string, string> = { Science: "Science Lab", ICT: "ICT Lab" };
export const DISTRICTS = ["Hodan", "Wadajir", "Waberi", "Hamar Weyne", "Dharkenley", "Yaqshid", "Karaan", "Howlwadaag"];

/* ------------------------------ Helpers & defaults ----------------------------- */

const pad = (n: number, size = 3) => String(n).padStart(size, "0");
/** Local calendar date as YYYY-MM-DD (toISOString would shift to UTC). */
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
const today = () => localIso(new Date());

/** The most recent school days (Saturday–Wednesday) up to and including `from`, newest first. */
export const recentSchoolDays = (count: number, from = new Date()) => {
    const days: string[] = [];
    const cursor = new Date(from);
    while (days.length < count) {
        const weekday = cursor.toLocaleDateString("en-US", { weekday: "long" });
        if (DAYS.includes(weekday)) days.push(localIso(cursor));
        cursor.setDate(cursor.getDate() - 1);
    }
    return days;
};

/** Default grading scale (Settings → Grading System → Restore Default). */
export const seedGrades = (): GradeBand[] => [
    { id: "A+", min: 90, max: 100, point: 4, remark: "Excellent" },
    { id: "A", min: 80, max: 89, point: 3.7, remark: "Very Good" },
    { id: "B", min: 70, max: 79, point: 3, remark: "Good" },
    { id: "C", min: 60, max: 69, point: 2.5, remark: "Satisfactory" },
    { id: "D", min: 50, max: 59, point: 2, remark: "Pass" },
    { id: "F", min: 0, max: 49, point: 0, remark: "Fail" },
];

/** Greedy, conflict-free weekly timetable: no teacher, room or class is double-booked. */
export const buildTimetable = (classes: SchoolClass[], teachers: Teacher[], subjects: Rec[] = []): Slot[] => {
    const slots: Slot[] = [];
    const busy = new Set<string>();
    const load: Record<string, number> = {};
    const names = subjects.filter(s => s.status !== "Inactive").map(s => String(s.name));
    const teachable = PERIODS.map((p, i) => ({ ...p, i })).filter(p => !p.isBreak);
    const quota = Object.fromEntries(subjects.map(s => [String(s.name), Number(s.periods) || 3]));
    classes.filter(c => c.status === "Active").forEach((cls, ci) => {
        const remaining = { ...quota };
        const subjectTeachers = (subject: string) => teachers.filter(t => t.subject === subject && t.status === "Active");
        DAYS.forEach((day, di) => teachable.forEach((period, pi) => {
            const order = [...names].sort((a, b) => remaining[b] - remaining[a] || ((names.indexOf(a) + ci + di + pi) % names.length) - ((names.indexOf(b) + ci + di + pi) % names.length));
            for (const subject of order) {
                if (remaining[subject] <= 0) continue;
                if (slots.filter(s => s.classId === cls.id && s.day === day && s.subject === subject).length >= 2) continue;
                const options = subjectTeachers(subject);
                // prefer a stable teacher per class, fall back to any free teacher of the subject
                const teacher = [options[ci % Math.max(1, options.length)], ...options].find(t => t && !busy.has(`${day}|${period.i}|t|${t.id}`) && (load[t.id] || 0) < t.maxPeriods);
                const room = SUBJECT_ROOMS[subject] || cls.room;
                if (!teacher || busy.has(`${day}|${period.i}|r|${room}`)) continue;
                busy.add(`${day}|${period.i}|t|${teacher.id}`);
                busy.add(`${day}|${period.i}|r|${room}`);
                load[teacher.id] = (load[teacher.id] || 0) + 1;
                remaining[subject]--;
                slots.push({ id: `${cls.id}-${day}-${period.i}`, classId: cls.id, day, period: period.i, subject, teacherId: teacher.id, room, type: "lesson" });
                break;
            }
        }));
    });
    return slots;
};

/* ------------------------------- Store core ------------------------------- */

export type Collections = {
    students: Student[]; teachers: Teacher[]; classes: SchoolClass[]; exams: Exam[]; results: Result[]; grades: GradeBand[]; timetable: Slot[];
    attendance: Attendance[]; examAttendance: Rec[]; staffAttendance: StaffAttendance[];
    academicYears: Rec[]; terms: Rec[]; levels: Rec[]; subjects: Rec[]; shifts: Rec[]; rooms: Rec[]; departments: Rec[]; staff: Rec[]; parents: Rec[]; addresses: Rec[];
    enrollments: Rec[]; subjectClasses: Rec[]; examSchedules: Rec[]; certificates: Rec[]; leaves: Rec[]; payroll: Rec[];
    feeStructure: Rec[]; studentCharges: Rec[]; feePayments: Rec[]; expenseCharges: Rec[]; expenses: Rec[]; expensePayments: Rec[];

};
export type CollectionKey = keyof Collections;

const STORAGE_PREFIX = "school-demo:v2:";
/** Every collection now comes from the database (lib/remoteCollections.ts); until it arrives a collection is empty. */
const seeds = new Proxy({} as { [K in CollectionKey]: () => Collections[K] }, { get: () => () => [] });

const cache: Partial<Collections> = {};
const listeners = new Set<() => void>();
let version = 0;

/* Collections that now live in the database (see lib/remoteCollections.ts): reads come from the server
   copy in memory and every change is sent to the API. */
const remotes: Partial<Record<CollectionKey, RemoteStore<any>>> = {};
export const registerRemote = (key: CollectionKey, store: RemoteStore<any>) => {
    remotes[key] = store;
    // the database is the only copy now: drop the old browser copy (demo data) of this table
    delete cache[key];
    try { localStorage.removeItem(STORAGE_PREFIX + key); } catch { /* storage blocked */ }
    store.onChange = () => { version++; listeners.forEach(listener => listener()); };
};
export const isRemote = (key: CollectionKey) => !!remotes[key];
/** Reloads a database collection (e.g. after the server changed related rows). */
export const reloadCollection = (key: CollectionKey) => remotes[key]?.load(true);
/** Lets screens that compute from several stores (reports, ledger) re-render when server data arrives. */
export const touchData = () => { version++; listeners.forEach(listener => listener()); };

function read<K extends CollectionKey>(key: K): Collections[K] {
    const remote = remotes[key];
    if (remote) return remote.peek() as Collections[K];
    if (cache[key]) return cache[key] as Collections[K];
    cache[key] = seeds[key]();
    return cache[key] as Collections[K];
}

function write<K extends CollectionKey>(key: K, value: Collections[K]) {
    cache[key] = value;
    version++;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Read-only view over every collection (lazily seeded). */
export const db: Collections = new Proxy({} as Collections, { get: (_, key) => read(key as CollectionKey) });

/** Re-renders on any store change; use the returned version as a memo dependency. */
export const useDb = () => ({ db, version: useSyncExternalStore(subscribe, () => version) });


type Row = { id: string };

/** The signed-in user, recorded on every record they add or change (shown in the "Who" column). */
let actor = "";
export const setActor = (name: string) => { actor = name; };
export const SYSTEM_ACTOR = "System";
const stamp = <T,>(item: T): T => actor ? { ...item, updatedBy: actor } : item;

/** Database collections return promises (the saved row comes back from the server). */
export type CollectionApi<T extends Row> = {
    add: (item: T) => void | Promise<T>;
    update: (item: T) => void | Promise<T>;
    remove: (id: string) => void | Promise<void>;
    removeMany: (ids: string[], reason?: string) => void | Promise<void>;
    /** Inserts new rows and replaces rows whose id already exists. Returns counts. */
    upsertMany: (items: T[]) => { created: number; updated: number } | Promise<{ created: number; updated: number }>;
    replaceAll: (items: T[]) => void | Promise<void>;
    remote?: boolean;
};

export function collectionApi<K extends CollectionKey>(key: K): CollectionApi<Collections[K][number]> {
    type T = Collections[K][number];
    const remote = remotes[key] as RemoteStore<any> | undefined;
    if (remote) {
        const exists = (item: T) => remote.rows.some((r: Row) => r.id === item.id);
        return {
            remote: true,
            add: item => remote.create(item) as Promise<T>,
            update: item => remote.update(item) as Promise<T>,
            remove: id => remote.remove(id),
            removeMany: async (ids, reason) => { for (const id of ids) await remote.remove(id, reason); },
            upsertMany: items => remote.upsertMany(items, item => !exists(item)),
            replaceAll: async items => { const replace = (remote as RemoteStore<any> & { replaceAllRows?: (rows: T[]) => Promise<void> }).replaceAllRows; if (!replace) throw new Error("Not supported"); await replace(items); },
        };
    }
    const current = () => read(key) as T[];
    const save = (items: T[]) => write(key, items as Collections[K]);
    return {
        add: item => save([stamp(item), ...current()]),
        update: item => save(current().map(row => row.id === item.id ? stamp(item) : row)),
        remove: id => save(current().filter(row => row.id !== id)),
        removeMany: ids => { const set = new Set(ids); save(current().filter(row => !set.has(row.id))); },
        upsertMany: items => {
            const map = new Map(current().map(row => [row.id, row]));
            let created = 0, updated = 0;
            items.forEach(item => { if (map.has(item.id)) updated++; else created++; map.set(item.id, stamp(item)); });
            save(Array.from(map.values()));
            return { created, updated };
        },
        replaceAll: items => save(items),
    };
}

export function useCollection<K extends CollectionKey>(key: K): [Collections[K], CollectionApi<Collections[K][number]>] {
    const data = useSyncExternalStore(subscribe, () => read(key));
    return [data, collectionApi(key)];
}

/** Active subject names from the Subjects module. */
export const useSubjects = () => {
    const [subjects] = useCollection("subjects");
    return subjects.filter(s => s.status !== "Inactive").map(s => String(s.name));
};

/* ------------------------------ Shared helpers ---------------------------- */

export const gradeFor = (percent: number, bands: GradeBand[]) => bands.find(b => percent >= b.min && percent <= b.max + 0.999) || bands[bands.length - 1];

export const nextId = (prefix: string, rows: Row[], size = 3) => {
    const max = rows.reduce((top, row) => {
        const match = row.id.match(/(\d+)$/);
        return row.id.startsWith(prefix) && match ? Math.max(top, Number(match[1])) : top;
    }, 0);
    return `${prefix}${pad(max + 1, size)}`;
};

export const formatDate = (value: string) => {
    if (!value) return "—";
    const date = new Date(value + (value.length === 10 ? "T00:00:00" : ""));
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();

export const todayIso = today;

/* --------------------------- Attendance & fee metrics --------------------------- */

type Index = { version: number; attendance: Map<string, Attendance[]>; paid: Map<string, number>; expected: Map<string, number> };
let index: Index | null = null;

const buildIndex = (): Index => {
    if (index && index.version === version) return index;
    const attendance = new Map<string, Attendance[]>();
    read("attendance").forEach(a => { const list = attendance.get(a.studentId) || []; list.push(a); attendance.set(a.studentId, list); });
    const paid = new Map<string, number>();
    read("feePayments").forEach(p => { if (p.status !== "Cancelled") paid.set(String(p.studentId), (paid.get(String(p.studentId)) || 0) + Number(p.amount || 0)); });
    // what each student owes comes from the charges actually posted to them (net of the discount stored on the charge)
    const expected = new Map<string, number>();
    read("studentCharges").forEach(c => { if (c.status !== "Cancelled") expected.set(String(c.studentId), (expected.get(String(c.studentId)) || 0) + Number(c.amount || 0) - Number(c.discount || 0) + Number(c.tax || 0)); });
    index = { version, attendance, paid, expected };
    return index;
};

/** Attendance and fee figures for a student, computed from the attendance and fee records. */
export const studentMetrics = (student: Student) => {
    const idx = buildIndex();
    const records = idx.attendance.get(student.id) || [];
    const present = records.filter(r => r.status === "Present" || r.status === "Late").length;
    const late = records.filter(r => r.status === "Late").length;
    const excused = records.filter(r => r.status === "Excused").length;
    const schoolDays = records.length;
    const level = read("classes").find(c => c.id === student.classId)?.level || "";
    const monthlyFee = Number(read("feeStructure").find(f => f.level === level && f.name === "Tuition Fee")?.amount || 0);
    const expected = idx.expected.get(student.id) || 0;
    const paid = idx.paid.get(student.id) || 0;
    return { schoolDays, present, absent: schoolDays - present - excused, late, excused, rate: schoolDays ? (present / schoolDays) * 100 : 100, monthlyFee, expected, paid, balance: Math.max(0, expected - paid) };
};

/**
 * Clean-up of everything older builds kept in this browser: every table now lives in the database,
 * and library, transport, communication, the local trash and the WAAFI test transactions were removed.
 */
export const clearBrowserCopies = () => {
    try {
        Object.keys(localStorage).filter(key => key.startsWith(STORAGE_PREFIX) || key.startsWith("school-demo:")).forEach(key => localStorage.removeItem(key));
        ["school-pricing-engine:v1", "school-pricing-engine:v2", "school-settings-waafi", "school-settings-waafi-transactions", "school-settings-branches", "school-organization",
            "school-settings-accounts", "school-settings-transfers", "school-settings-incomes",
            "school-reference-settings", "school-organization-profile", "school-branch-settings", "school-role-creators", "school-theme"].forEach(key => localStorage.removeItem(key));
    } catch { /* storage blocked */ }
};
