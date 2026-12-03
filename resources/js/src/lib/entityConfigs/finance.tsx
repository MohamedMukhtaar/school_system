/* Finance: Student Payments (receipts), Fee Structure (Pricing Engine), Expenses, Expense Categories, Expense Payments, Payroll.
   Student Charges has its own page. */
import { Rec, todayIso } from "../schoolData";
import { choice, methods, money, PAYMENT_LOCK, ref, status, unique, year } from "./helpers";
import { accounts } from "../stores/money";
import { PATHS } from "./groups";
import type { EntityConfig } from "./types";

export const studentPaymentsModule: EntityConfig = {
    dateFilter: "date", key: "feePayments", path: PATHS.studentPayments, group: "finance", title: "Student Payments", singular: "Student Payment",
    description: "Payments received from students against their charges.",
    idMode: "auto", idPrefix: "RCPT-", idSize: 4, idGenerator: ref("Receipt", "date"), idLabel: "Receipt No",
    fields: [
        { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students, formChoices: choice.payers, lockOnEdit: PAYMENT_LOCK },
        { key: "feeType", label: "Fee Type", required: true, type: "select", choices: choice.feeTypes, filter: true, lockOnEdit: PAYMENT_LOCK },
        { key: "amount", label: "Amount", required: true, type: "money", min: 0, lockOnEdit: PAYMENT_LOCK },
        { key: "date", label: "Payment Date", required: true, type: "date", default: () => todayIso() },
        { key: "method", label: "Payment Method", required: true, type: "select", options: methods, default: "Cash", filter: true },
        { key: "reference", label: "Reference Number" },
        { key: "accountId", label: "Account", type: "select", choices: db => accounts.rows.filter(a => a.status !== false).map(a => ({ value: String(a.id), label: `${a.institution || "Account"} – ${a.number || a.id}` })) },
        status(["Paid", "Cancelled"]),
    ],
    extraColumns: db => [{
        key: "class", header: "Class",
        value: r => { const s = db.students.find(x => x.id === r.studentId); return db.classes.find(c => c.id === s?.classId)?.name || "—"; },
    }],
    // a payment settles charges: it can never be more than the student still owes for that fee
    validate: (row, db, editingId) => {
        if (String(row.status) === "Cancelled") return [];
        const charged = db.studentCharges
            .filter(c => c.studentId === row.studentId && c.feeName === row.feeType && c.status !== "Cancelled")
            .reduce((a, c) => a + Number(c.amount) - Number(c.discount || 0) + Number(c.tax || 0), 0);
        const paid = db.feePayments
            .filter(p => p.id !== editingId && p.studentId === row.studentId && p.feeType === row.feeType && p.status !== "Cancelled")
            .reduce((a, p) => a + Number(p.amount), 0);
        const due = Math.round((charged - paid) * 100) / 100;
        if (Number(row.amount) <= due + 0.001) return [];
        return [due <= 0
            ? `Nothing is owed for ${row.feeType}. Charge the student first in Student Charges.`
            : `Only $${due.toFixed(2)} is owed for ${row.feeType}. Record the payment for that amount or less.`];
    },
};

/** Edited in the Pricing Engine (no page of its own). */
export const feeStructureModule: EntityConfig = {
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
};

export const expensesModule: EntityConfig = {
    dateFilter: "date", key: "expenses", path: PATHS.expenses, group: "expenses", title: "Expenses", singular: "Expense", description: "School operating expenses by category.",
    idMode: "auto", idPrefix: "EXP-", idSize: 4, idGenerator: ref("Expense", "date"), idLabel: "Expense ID", primary: "title",
    fields: [
        { key: "title", label: "Expense Title", required: true },
        { key: "chargeId", label: "Expense Category", required: true, type: "select", choices: choice.charges, filter: true, aliases: ["category", "expense charge"] },
        { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
        { key: "date", label: "Expense Date", required: true, type: "date", default: () => todayIso() },
        { key: "reference", label: "Reference" },
        status(["Approved", "Pending", "Rejected"]),
        { key: "description", label: "Description", type: "textarea", full: true },
    ],
};

const spent = (db: Parameters<NonNullable<EntityConfig["extraColumns"]>>[0], id: string) =>
    db.expenses.filter(e => e.chargeId === id && e.status === "Approved").reduce((a, e) => a + Number(e.amount), 0);

export const expenseCategoriesModule: EntityConfig = {
    key: "expenseCharges", path: PATHS.expenseCategories, group: "expenses", title: "Expense Categories", singular: "Expense Category",
    description: "Expense categories and their default amounts.",
    idMode: "auto", idPrefix: "CHG-", idSize: 2, idLabel: "Category ID", primary: "name",
    fields: [
        { key: "name", label: "Category Name", required: true },
        { key: "category", label: "Group", required: true, type: "select", options: ["Utilities", "Supplies", "Maintenance", "Transport", "Activities", "Salaries", "Other"], filter: true },
        { key: "defaultAmount", label: "Default Amount", type: "money", min: 0 },
        status(),
        { key: "description", label: "Description", type: "textarea", full: true },
    ],
    extraColumns: db => [{ key: "spent", header: "Total Spent", value: r => spent(db, r.id), render: r => money(spent(db, r.id)) }],
    deleteGuard: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        return db.expenses.some(e => ids.has(String(e.chargeId))) ? "Expenses use this category. Move them to another category first." : null;
    },
};

export const expensePaymentsModule: EntityConfig = {
    dateFilter: "date", key: "expensePayments", path: PATHS.expensePayments, group: "expenses", title: "Expense Payments", singular: "Expense Payment",
    description: "Payments made against approved expenses.",
    idMode: "auto", idPrefix: "EPY-", idSize: 4, idGenerator: ref("Payment", "date"), idLabel: "Payment ID",
    fields: [
        { key: "expenseId", label: "Expense", required: true, type: "select", choices: choice.expenses },
        { key: "payee", label: "Payee", required: true },
        { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
        { key: "date", label: "Payment Date", required: true, type: "date", default: () => todayIso() },
        { key: "method", label: "Payment Method", type: "select", options: methods, filter: true },
        { key: "reference", label: "Reference" },
        { key: "accountId", label: "Account", type: "select", choices: db => accounts.rows.filter(a => a.status !== false).map(a => ({ value: String(a.id), label: `${a.institution || "Account"} – ${a.number || a.id}` })) },
        status(["Paid", "Pending"]),
    ],
};

const net = (r: Rec) => Number(r.basic) + Number(r.allowances || 0) - Number(r.deductions || 0);

export const payrollModule: EntityConfig = {
    key: "payroll", path: PATHS.payroll, group: "payroll", title: "Payroll", singular: "Payroll Entry", description: "Monthly salary payments for teachers and staff.",
    idMode: "auto", idPrefix: "PAY-", idGenerator: ref("Payroll", "period", true), idLabel: "Payroll ID",
    fields: [
        { key: "employeeId", label: "Employee", required: true, type: "select", choices: choice.employees },
        { key: "period", label: "Pay Period", required: true, type: "month", filter: true, default: () => todayIso().slice(0, 7) },
        { key: "basic", label: "Basic Salary", required: true, type: "money", min: 0 },
        { key: "allowances", label: "Allowances", type: "money", min: 0, default: "0" },
        { key: "deductions", label: "Deductions", type: "money", min: 0, default: "0" },
        { key: "method", label: "Payment Method", type: "select", options: methods, default: "Bank Transfer" },
        { key: "accountId", label: "Account", type: "select", choices: db => accounts.rows.filter(a => a.status !== false).map(a => ({ value: String(a.id), label: `${a.institution || "Account"} – ${a.number || a.id}` })) },
        status(["Pending", "Paid"]),
    ],
    extraColumns: () => [{ key: "net", header: "Net Salary", value: r => net(r), render: r => <b>{money(net(r))}</b> }],
    validate: (row, db, editingId) => unique(db, "payroll", row, editingId, ["employeeId", "period"], "This employee already has a payroll entry for that month."),
};

export const FINANCE_MODULES = [studentPaymentsModule, feeStructureModule, expensesModule, expenseCategoriesModule, expensePaymentsModule, payrollModule];
