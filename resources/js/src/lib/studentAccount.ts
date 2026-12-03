/* Student account: every charge posted to a student (with its discount and tax) and every payment,
   in date order. Used by the Student Financial Statement, Accounts Receivable and the general ledger,
   so a student's balance is the same everywhere. */
import { ACADEMIC_YEAR, BILLED_MONTHS } from "./schoolData";
import type { Rec, SchoolClass, Student } from "./schoolData";

export type StatementLine = { id: string; date: string; ref: string; description: string; debit: number; credit: number; kind: "charge" | "discount" | "tax" | "payment"; fee: string };
export type AccountData = { classes: SchoolClass[]; feeStructure: Rec[]; studentCharges: Rec[]; feePayments: Rec[] };

const round = (value: number) => Math.round(value * 100) / 100;
const CODES: Record<string, string> = { "Tuition Fee": "TUI", "Examination Fee": "EXAM", "Transport Fee": "TRN" };
const code = (fee: string) => CODES[fee] || fee.replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase() || "FEE";
const monthName = (date: string) => new Date(`${date}T00:00:00`).toLocaleString("en-US", { month: "long", year: "numeric" });
const addMonths = (date: string, months: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + months); return d.toISOString().slice(0, 10); };

/** First day of the billing term: the current month and the months before it that Fee Collection counts as billed. */
export const billingStart = (_feePayments?: Rec[], today = new Date()) => {
    const d = new Date(Date.UTC(today.getFullYear(), today.getMonth() - (BILLED_MONTHS - 1), 1));
    return d.toISOString().slice(0, 10);
};

/** Mandatory fees for the student's level this academic year (the same items Fee Collection expects). */
export const billableFees = (student: Student, data: AccountData) => {
    const level = data.classes.find(c => c.id === student.classId)?.level || "";
    return data.feeStructure.filter(f => f.level === level && f.status !== "Inactive" && f.required === "Yes" && (!f.academicYear || f.academicYear === ACADEMIC_YEAR));
};

/** Total owed by one charge before payments. */
export const chargeTotal = (charge: Rec) => round(Number(charge.amount || 0) - Number(charge.discount || 0) + Number(charge.tax || 0) + Number(charge.fine || 0));

/**
 * The browser may still have the charge row from before a new receipt was saved.
 * Receipt rows identify their exact charge, so calculate the live remaining balance from them
 * whenever they are present; otherwise use the server's persisted balance.
 */
export const remainingChargeBalance = (charge: Rec, payments: Rec[]) => {
    const linked = payments.filter(payment => payment.status !== "Cancelled" && String(payment.chargeNo || "") === String(charge.id));
    if (linked.length) return Math.max(0, round(chargeTotal(charge) - linked.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)));
    const persisted = Number(charge.balance);
    return Number.isFinite(persisted) ? Math.max(0, round(persisted)) : chargeTotal(charge);
};

export function studentStatement(student: Student, data: AccountData): StatementLine[] {
    const lines: StatementLine[] = [];
    // charges posted in Student Charges, with the discount and tax fixed when the charge was made
    data.studentCharges.filter(c => c.studentId === student.id && c.status !== "Cancelled").forEach(c => {
        const ref = String(c.id), fee = String(c.feeName), date = String(c.date);
        lines.push({ id: `${ref}-C`, date, ref, description: `${fee} – ${periodLabel(String(c.period || ""))}`, debit: Number(c.amount) || 0, credit: 0, kind: "charge", fee });
        if (Number(c.discount) > 0) lines.push({ id: `${ref}-D`, date, ref, description: `Discount on ${fee}${c.discountNote ? ` – ${c.discountNote}` : ""}`, debit: 0, credit: Number(c.discount), kind: "discount", fee });
        if (Number(c.tax) > 0) lines.push({ id: `${ref}-T`, date, ref, description: `Tax on ${fee}`, debit: Number(c.tax), credit: 0, kind: "tax", fee });
    });
    data.feePayments.filter(p => p.studentId === student.id && p.status !== "Cancelled").forEach(p => lines.push({
        id: String(p.id), date: String(p.date), ref: String(p.id), description: `Payment – ${p.feeType}${p.method ? ` (${p.method}${p.reference ? ` ${p.reference}` : ""})` : ""}`, debit: 0, credit: Number(p.amount) || 0, kind: "payment", fee: String(p.feeType),
    }));
    const order = { charge: 0, tax: 1, discount: 2, payment: 3 };
    return lines.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind] || a.ref.localeCompare(b.ref));
}

/** "2026-09" → "September 2026"; term and year periods are shown as they are. */
export const periodLabel = (period: string) => /^\d{4}-\d{2}$/.test(period) ? monthName(`${period}-01`) : period;

export const statementTotals = (lines: StatementLine[]) => {
    const charges = round(lines.filter(l => l.kind === "charge" || l.kind === "tax").reduce((a, l) => a + l.debit, 0));
    const discounts = round(lines.filter(l => l.kind === "discount").reduce((a, l) => a + l.credit, 0));
    const tax = round(lines.filter(l => l.kind === "tax").reduce((a, l) => a + l.debit, 0));
    const paid = round(lines.filter(l => l.kind === "payment").reduce((a, l) => a + l.credit, 0));
    return { charges, discounts, tax, paid, balance: round(charges - discounts - paid) };
};
