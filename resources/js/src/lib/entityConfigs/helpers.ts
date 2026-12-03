/* Dropdown choices and small rules shared by the module definitions. */
import { generateRef, RefKind } from "../numbering";
import { ACADEMIC_YEAR, CollectionKey, Rec, studentMetrics } from "../schoolData";
import type { Db, Field, Row } from "./types";

/** "Area, Village, District" for an address record. */
export const addressLabel = (a: Rec) => [a.area, a.village, a.district].filter(Boolean).join(", ") || String(a.id);
/** Local phone number without the country code or spaces: "+252 61 200 4100" → "612004100". */
export const localPhone = (phone: unknown) => String(phone || "").replace(/\D/g, "").replace(/^252/, "") || "—";

const byName = (rows: Rec[]) => rows.map(r => ({ value: String(r.name), label: String(r.name) }));

/** Category name (or title fallback) for an expense charge record. */
export const expenseCategoryName = (db: Db, expense: Rec | undefined) => {
    if (!expense) return "";
    return String(db.expenseCharges.find(c => c.id === String(expense.chargeId))?.name || expense.title || expense.id || "");
};

/** Unpaid balance remaining on an expense charge after recorded payments. */
export const expenseRemaining = (db: Db, expense: Rec | undefined, excludePaymentId?: string | null) => {
    if (!expense) return 0;
    const paid = db.expensePayments
        .filter(p => String(p.expenseId) === String(expense.id) && (!excludePaymentId || String(p.id) !== String(excludePaymentId)))
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    return Math.max(0, Math.round((Number(expense.amount || 0) - paid) * 100) / 100);
};

/** Options of the dropdowns that point to another table. */
export const choice = {
    years: (db: Db) => db.academicYears.map(y => ({ value: y.id, label: y.id, hint: y.isCurrent === "Yes" ? "Current" : "" })),
    terms: (db: Db) => db.terms.map(t => ({ value: t.id, label: String(t.name), hint: String(t.academicYear) })),
    classes: (db: Db) => db.classes.map(c => ({ value: c.id, label: c.name, hint: c.id })),
    // Classes are permanent; the academic year is stored on the enrollment or assignment.
    classesInYear: (db: Db) => choice.classes(db),
    // people are picked as "Name--phone" on one line; tables still show just the name
    students: (db: Db) => db.students.filter(s => s.status === "Active").map(s => ({ value: s.id, label: s.name, pick: `${s.name}--${localPhone(s.phone)}`, hint: `${s.id} ${db.classes.find(c => c.id === s.classId)?.name || s.classId}` })),
    studentsInClass: (db: Db, values: Record<string, string>) => {
        if (!values.classId) return [];
        const enrolled = new Set(db.enrollments
            .filter(e => e.classId === values.classId && (!values.academicYear || e.academicYear === values.academicYear) && e.status === "Active")
            .map(e => String(e.studentId)));
        return choice.students(db).filter(student => enrolled.has(student.value));
    },
    parents: (db: Db) => db.parents.map(p => ({ value: p.id, label: String(p.name), pick: `${p.name}--${localPhone(p.phone)}`, hint: `${p.id} ${p.altPhone || ""}` })),
    addresses: (db: Db) => db.addresses.map(a => ({ value: a.id, label: addressLabel(a), hint: String(a.id) })),
    /** Payment form: name--phone--balance (e.g. "Khadija Nur--612004100--$130"), so the cashier sees what is owed before choosing. */
    payers: (db: Db) => db.students.filter(s => s.status === "Active").map(s => {
        const balance = studentMetrics(s).balance;
        return { value: s.id, label: `${s.name}--${localPhone(s.phone)}--$${Number(balance.toFixed(2))}` };
    }),
    teachers: (db: Db) => db.teachers.map(t => ({ value: t.id, label: t.name, pick: `${t.name}--${localPhone(t.phone)}`, hint: `${t.id} ${t.subject}` })),
    teacherClasses: (db: Db) => db.teachers.map(t => ({ value: t.id, label: t.name, pick: `${t.name}--${localPhone(t.phone)}--${t.subject}`, hint: t.id })),
    employees: (db: Db) => [
        ...db.teachers.map(t => ({ value: t.id, label: t.name, pick: `${t.name}--${localPhone(t.phone)}`, hint: `${t.id} Teacher ${t.subject}` })),
        ...db.staff.map(s => ({ value: s.id, label: String(s.name), pick: `${s.name}--${localPhone(s.phone)}`, hint: `${s.id} ${s.designation}` })),
    ],
    people: (db: Db) => [...choice.students(db), ...choice.employees(db)],
    subjects: (db: Db) => byName(db.subjects),
    levels: (db: Db) => byName(db.levels),
    stages: (db: Db) => byName(db.stages.filter(s => s.status !== "Inactive")),
    shifts: (db: Db) => byName(db.shifts),
    rooms: (db: Db) => db.rooms.map(r => ({ value: String(r.name), label: String(r.name), hint: String(r.type) })),
    exams: (db: Db) => db.exams.map(e => ({ value: e.id, label: e.name, hint: e.id })),
    /** Expense categories (table expense_categories). */
    charges: (db: Db) => db.expenseCharges.filter(c => c.status !== "Inactive").map(c => ({ value: c.id, label: String(c.name), hint: String(c.description || "") })),
    expenses: (db: Db) => db.expenses.map(e => ({
        value: e.id,
        label: expenseCategoryName(db, e),
        hint: `$${e.amount} · ${e.id}`,
    })),
    accounts: (db: Db) => (db.accounts || [])
        .filter(a => a.status !== false)
        .map(a => ({
            value: String(a.id),
            label: `${a.institution || a.type || a.id} (${a.type}) — ${money(Number(a.balance ?? a.opening ?? 0))}`,
            hint: String(a.number || a.kind || ""),
        })),
    feeTypes: (db: Db) => [...new Set(db.feeStructure.map(f => String(f.name)))].map(n => ({ value: n, label: n })),
};

/** Reference number from Settings → Numbering & References, dated by one of the record's fields. */
export const ref = (kind: RefKind, dateKey?: string, month = false) => (row: Row, taken: string[]) =>
    generateRef(kind, taken, dateKey ? (month ? `${row[dateKey] || ""}-01` : String(row[dateKey] || "")) || undefined : undefined);

/** Status dropdown (first option is the default). */
export const status = (options = ["Active", "Inactive"]): Field => ({ key: "status", label: "Status", type: "select", options, default: options[0] });
/** Academic year dropdown (defaults to the current year). */
export const year: Field = { key: "academicYear", label: "Academic Year", required: true, type: "select", choices: choice.years, default: () => ACADEMIC_YEAR, filter: true };
/** Current academic year for operational records; administrators change it only in Academics. */
export const currentYear: Field = { ...year, fixed: true };
/** Current term of the current academic year for operational records. */
export const currentTerm: Field = {
    key: "term", label: "Term", required: true, type: "select", choices: choice.terms, filter: true, fixed: true,
    formChoices: (db, values) => choice.terms(db).filter(option => {
        const term = db.terms.find(item => item.id === option.value);
        return term?.academicYear === (values.academicYear || ACADEMIC_YEAR);
    }),
    default: db => String(db.terms.find(item => item.academicYear === ACADEMIC_YEAR && item.isCurrent === "Yes")?.id || ""),
};
export const genders = ["Male", "Female"];
/** Legacy EVC Plus values remain readable; new student payments only show methods with active Finance Accounts. */
export const methods = ["Cash", "Bank Transfer", "Mobile Wallet", "WAAFI", "EVC Plus"];
/** A saved payment is already spread over the student's charges: it is corrected by cancelling it and recording a new one. */
export const PAYMENT_LOCK = "A saved payment cannot be changed. Set its status to Cancelled and record a new payment.";

export const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** "End … must be after the start" check for two date / time fields. */
export const endAfterStart = (startKey: string, endKey: string, label: string) => (row: Row) =>
    row[startKey] && row[endKey] && String(row[endKey]) < String(row[startKey]) ? [`${label} must be after the start`] : [];

/** Another row already has the same values for these keys. */
export const unique = (db: Db, key: CollectionKey, row: Row, editingId: string | null, keys: string[], message: string) =>
    (db[key] as Rec[]).some(r => r.id !== editingId && keys.every(k => String(r[k]) === String(row[k]))) ? [message] : [];

/** Name of a student, teacher or staff member from their id. */
export const personName = (db: Db, id: string) => choice.people(db).find(p => p.value === id)?.label || id;

/** "1 student is" / "3 students are" */
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
