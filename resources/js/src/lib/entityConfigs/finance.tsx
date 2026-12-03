/* Finance: Payments (receipts), Fee Structure (Pricing Engine), Expenses, Expense Categories, Expense Payments, Payroll.
   Charges has its own page. */
import { Rec, todayIso } from "../schoolData";
import { choice, expenseCategoryName, expenseRemaining, methods, money, PAYMENT_LOCK, ref, status, unique, year } from "./helpers";
import { PATHS } from "./groups";
import type { EntityConfig } from "./types";
import { accountById, accountFor, methodForAccount, paymentMethodOptions } from "../stores/money";

export const studentPaymentsModule: EntityConfig = {
    dateFilter: "date", key: "feePayments", path: PATHS.studentPayments, group: "finance", title: "Payments", singular: "Payment",
    description: "Payments received against student charges.",
    permissions: { create: "create receipts", edit: "edit receipts", delete: "delete receipts" },
    idMode: "auto", idPrefix: "RCPT-", idSize: 4, idGenerator: ref("Receipt", "date"), idLabel: "Receipt No",
    fields: [
        { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students, formChoices: choice.payers, lockOnEdit: PAYMENT_LOCK },
        { key: "feeType", label: "Fee Type", required: true, type: "select", choices: choice.feeTypes, filter: true, lockOnEdit: PAYMENT_LOCK },
        { key: "amount", label: "Amount", required: true, type: "money", min: 0, lockOnEdit: PAYMENT_LOCK },
        { key: "date", label: "Payment Date", required: true, type: "date", default: () => todayIso() },
        { key: "accountId", label: "Finance Account", required: true, type: "select", searchable: true, choices: choice.accounts, default: db => choice.accounts(db)[0]?.value || "", lockOnEdit: PAYMENT_LOCK },
        { key: "method", label: "Payment Method", type: "select", options: methods, default: () => paymentMethodOptions()[0]?.value || "Cash", filter: true, fixed: true },
        { key: "reference", label: "Reference Number", placeholder: "e.g. TXN-5581" },
        status(["Paid", "Cancelled"]),
    ],
    extraColumns: db => [{
        key: "class", header: "Class",
        value: r => { const s = db.students.find(x => x.id === r.studentId); return db.classes.find(c => c.id === s?.classId)?.name || "—"; },
    }],
    // a payment settles charges: it can never be more than the student still owes for that fee
    validate: (row, db, editingId) => {
        if (String(row.status) === "Cancelled") return [];
        const hasAcct = (row.accountId && accountById(row.accountId)) || accountFor(row.method);
        if (!hasAcct) return ["Select an active Finance Account to receive this payment."];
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
    dateFilter: "date", key: "expenses", path: PATHS.expenses, group: "expenses", title: "Expense Charges", singular: "Expense Charge", description: "School operating expense charges by category.",
    idMode: "auto", idPrefix: "EXP-", idSize: 4, idGenerator: ref("Expense", "date"), idLabel: "Expense ID", primary: "chargeId",
    fields: [
        { key: "chargeId", label: "Expense Category", required: true, type: "select", searchable: true, choices: choice.charges, filter: true, aliases: ["category", "expense charge", "title"] },
        { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
        { key: "date", label: "Expense Date", required: true, type: "date", default: () => todayIso() },
        { key: "reference", label: "Reference", placeholder: "e.g. INV-104" },
        status(["Approved", "Pending", "Rejected"]),
        { key: "description", label: "Description", type: "textarea", full: true, placeholder: "e.g. Monthly electricity bill" },
    ],
    extraColumns: db => [{
        key: "balance",
        header: "Payment",
        value: r => expenseRemaining(db, r),
        render: r => {
            if (r.status === "Rejected") return <span className="muted">—</span>;
            const due = expenseRemaining(db, r);
            return due <= 0.001 ? <span className="status-pill">Paid</span> : <b>{money(due)} due</b>;
        },
    }],
};

export const expenseCategoriesModule: EntityConfig = {
    key: "expenseCharges", path: PATHS.expenseCategories, group: "expenses", title: "Expense Categories", singular: "Expense Category",
    description: "Expense categories.",
    idMode: "auto", idPrefix: "CHG-", idSize: 2, idLabel: "Category ID", primary: "name",
    fields: [
        { key: "name", label: "Category Name", required: true, placeholder: "e.g. Electricity" },
        status(),
        { key: "description", label: "Description", type: "textarea", full: true, list: true, placeholder: "Optional category notes" },
    ],
    deleteGuard: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        return db.expenses.some(e => ids.has(String(e.chargeId))) ? "Expenses use this category. Move them to another category first." : null;
    },
};

export const expensePaymentsModule: EntityConfig = {
    dateFilter: "date", key: "expensePayments", path: PATHS.expensePayments, group: "expenses", title: "Expense Payments", singular: "Expense Payment",
    description: "Payments made against charged expenses.",
    idMode: "auto", idPrefix: "EPY-", idSize: 4, idGenerator: ref("Payment", "date"), idLabel: "Payment ID",
    fields: [
        {
            key: "expenseId", label: "Expense", required: true, type: "select", searchable: true, choices: choice.expenses,
            formChoices: (db, values) => db.expenses
                .filter(e => e.status !== "Rejected" && (e.id === values.expenseId || expenseRemaining(db, e) > 0.001))
                .map(e => {
                    const due = expenseRemaining(db, e);
                    return { value: e.id, label: `${expenseCategoryName(db, e)} (${e.id}) — ${money(due)} due`, hint: `${e.date} · ${e.status}` };
                }),
        },
        { key: "payee", label: "Payee", required: true, placeholder: "e.g. Power Utility Company" },
        { key: "amount", label: "Amount", required: true, type: "money", min: 0 },
        { key: "date", label: "Payment Date", required: true, type: "date", default: () => todayIso() },
        {
            key: "accountId", label: "Finance Account", required: true, type: "select", searchable: true, choices: choice.accounts,
            default: db => {
                const best = (db.accounts || []).find(a => a.status !== false && Number(a.balance ?? a.opening ?? 0) > 0);
                return String(best?.id || choice.accounts(db)[0]?.value || "");
            },
        },
        { key: "method", label: "Payment Method", type: "select", options: methods, default: () => paymentMethodOptions()[0]?.value || "Cash", filter: true, fixed: true },
        { key: "reference", label: "Reference", placeholder: "e.g. TXN-2045" },
        status(["Paid", "Pending"]),
    ],
    validate: (row, db, editingId) => {
        const acct = row.accountId ? accountById(row.accountId) : undefined;
        if (String(row.status) !== "Pending" && !acct && !accountFor(row.method)) {
            return ["Select an active Finance Account to pay this expense from."];
        }
        const expense = db.expenses.find(e => e.id === row.expenseId);
        if (!expense) return ["Select a valid expense charge."];
        if (expense.status === "Rejected") return ["Cannot record payment for a rejected expense charge."];
        const due = expenseRemaining(db, expense, editingId);
        if (Number(row.amount) <= 0) return ["Payment amount must be greater than zero."];
        if (Number(row.amount) > due + 0.001) {
            return [due <= 0 ? "This expense charge has already been paid in full." : `Only ${money(due)} remains to be paid for this expense charge.`];
        }
        if (String(row.status) !== "Pending" && acct) {
            const existing = editingId ? db.expensePayments.find(p => p.id === editingId) : undefined;
            const prevSame = existing && existing.status !== "Pending" && String(existing.accountId) === String(row.accountId) ? Number(existing.amount || 0) : 0;
            const available = Number(acct.balance ?? acct.opening ?? 0) + prevSame;
            if (Number(row.amount) > available + 0.001) {
                return [`Insufficient balance in ${acct.institution || acct.type}: available ${money(available)}.`];
            }
        }
        if (acct && !row.method) row.method = methodForAccount(row.accountId);
        return [];
    },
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
