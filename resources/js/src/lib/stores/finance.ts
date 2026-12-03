/* Payroll, fee structure, student charges and payments (receipts), expenses, expense payments and student discounts. */
import axiosInstance from "../../utils/axios";
import { cap, lower, RemoteRow, RemoteStore } from "../remote";
import { day, dbId, dbIdByName, num, orNull, text, today, ui, who } from "./convert";
import { academicYears, expenseCharges, levels, yearUi } from "./lookups";
import { accountById, accountFor, accounts, KIND_METHOD, methodForAccount, METHOD_KIND, schemes } from "./money";
import { employeeDb, employeeUi, staff, teachers } from "./people";
import { students } from "./academics";

export const payroll = new RemoteStore<RemoteRow>({
    resource: "payroll",
    deps: () => [teachers, staff, accounts],
    toUi: r => ({
        id: text(r.payroll_no) || String(r.id), apiId: r.id, employeeId: employeeUi(r.staff_id), period: `${r.year}-${String(r.month).padStart(2, "0")}`, basic: num(r.basic_salary),
        allowances: num(r.allowances), deductions: num(r.deductions), accountId: r.account_id ? String(r.account_id) : "", method: text(r.payment_method) || (r.account_id ? methodForAccount(r.account_id) : "Bank Transfer"), paidOn: day(r.payment_date), remarks: text(r.remarks), status: r.status === "paid" ? "Paid" : "Pending", ...who(r),
    }),
    toApi: (u, creating) => {
        const [year, month] = text(u.period).split("-").map(Number), paid = u.status === "Paid";
        const acctId = paid ? (u.accountId ? Number(u.accountId) : accountFor(u.method)) : null;
        return {
            staff_id: employeeDb(u.employeeId), year, month, basic_salary: num(u.basic), allowances: num(u.allowances), deductions: num(u.deductions),
            payment_method: paid ? (u.accountId ? methodForAccount(u.accountId) : orNull(u.method)) : null,
            remarks: orNull(u.remarks), status: paid ? "paid" : "pending", account_id: acctId, payment_date: paid ? (u.paidOn || (creating ? today() : today())) : null,
        };
    },
});

export const feeStructure = new RemoteStore<RemoteRow>({
    resource: "fee-structures",
    deps: () => [levels, academicYears],
    toUi: r => ({
        id: String(r.id), name: text(r.fee_type?.name), level: levels.byApi(r.level_id)?.name || "", academicYear: yearUi(r.academic_year_id), amount: num(r.amount),
        frequency: text(r.frequency) || "Monthly", required: r.is_required ? "Yes" : "No", status: cap(r.status) || "Active", ...who(r),
    }),
    toApi: u => ({
        fee_name: u.name, level_id: dbIdByName(levels, u.level), academic_year_id: dbId(academicYears, u.academicYear), amount: num(u.amount), frequency: u.frequency || "Monthly",
        is_required: u.required !== "No", status: lower(u.status) || "active",
    }),
});

/** Table charges (screen: Student Charges). */
export const studentCharges = new RemoteStore<RemoteRow>({
    resource: "charges",
    deps: () => [students, academicYears],
    bulk: true,
    toUi: r => {
        const student = students.byApi(r.student_id);
        return {
            id: text(r.charge_no) || String(r.id), apiId: r.id, studentId: student?.id || "", feeName: text(r.fee_type?.name), level: student?.level || "", academicYear: yearUi(r.academic_year_id),
            amount: num(r.amount), discount: num(r.discount), discountNote: text(r.discount_note), tax: num(r.tax), period: text(r.period), date: day(r.issue_date), note: text(r.notes),
            status: cap(text(r.status)) || "Unpaid", paid: num(r.paid_amount), balance: num(r.balance), cancelReason: text(r.cancel_reason), ...who(r),
        };
    },
    toApi: (u, creating) => creating
        ? {
            student_id: dbId(students, u.studentId), fee_name: u.feeName, academic_year_id: dbId(academicYears, u.academicYear), period: orNull(u.period), amount: num(u.amount),
            discount: num(u.discount), discount_note: orNull(u.discountNote), tax: num(u.tax), issue_date: u.date || today(), notes: orNull(u.note),
        }
        : { notes: orNull(u.note), ...(u.status === "Cancelled" ? { status: "cancelled", cancel_reason: orNull(u.cancelReason) } : {}) },
});

/** Table receipts (screen: Student Payments). */
export const feePayments = new RemoteStore<RemoteRow>({
    resource: "receipts",
    deps: () => [students, accounts],
    toUi: r => ({
        id: text(r.receipt_no) || String(r.id), apiId: r.id, studentId: ui(students, r.student_id), feeType: text(r.charge?.fee_type?.name), amount: num(r.amount_paid),
        date: day(r.payment_date), accountId: r.account_id ? String(r.account_id) : "", method: KIND_METHOD[r.method] || "Cash", reference: text(r.transaction_id), status: r.status === "cancelled" ? "Cancelled" : "Paid",
        chargeNo: text(r.charge?.charge_no), ...who(r),
    }),
    toApi: u => ({
        payment_date: u.date, method: METHOD_KIND[text(u.method)] || "cash", transaction_id: orNull(u.reference), status: u.status === "Cancelled" ? "cancelled" : "active",
        cancel_reason: orNull(u.cancelReason),
    }),
    // the server spreads the amount over the student's open charges for that fee (one receipt per charge)
    create: async u => {
        const acct = u.accountId ? accountById(u.accountId) : undefined;
        const resolvedMethod = acct ? String(acct.kind || "cash") : (METHOD_KIND[text(u.method)] || "cash");
        const resolvedAccountId = acct ? Number(acct.id) : accountFor(u.method);
        const response = await axiosInstance.post("/school/payments", {
            student_id: dbId(students, u.studentId), fee_name: u.feeType, amount: num(u.amount), payment_date: u.date || today(), method: resolvedMethod,
            account_id: resolvedAccountId, transaction_id: orNull(u.reference),
        });
        // Receipts change charges.paid_amount/balance and accounts.current_balance on the server.
        await Promise.all([studentCharges.load(true), accounts.load(true)]);
        return response.data.data;
    },
});

export const expenses = new RemoteStore<RemoteRow>({
    resource: "expenses",
    deps: () => [expenseCharges],
    toUi: r => ({
        id: text(r.expense_no) || String(r.id), apiId: r.id, title: text(r.title), chargeId: r.expense_category_id ? String(r.expense_category_id) : "", amount: num(r.amount),
        date: day(r.expense_date), reference: text(r.reference_no), description: text(r.description), status: cap(r.status) || "Approved", ...who(r),
    }),
    toApi: u => ({
        title: text(u.title) || expenseCharges.byApi(dbId(expenseCharges, u.chargeId))?.name || "Expense Charge", expense_category_id: dbId(expenseCharges, u.chargeId), amount: num(u.amount), expense_date: u.date, reference_no: orNull(u.reference),
        description: orNull(u.description), status: lower(u.status) || "approved",
    }),
});

export const expensePayments = new RemoteStore<RemoteRow>({
    resource: "expense-payments",
    deps: () => [expenses, accounts],
    toUi: r => ({
        id: text(r.payment_no) || String(r.id), apiId: r.id, expenseId: ui(expenses, r.expense_id), payee: text(r.payee), amount: num(r.amount), date: day(r.payment_date),
        accountId: r.account_id ? String(r.account_id) : "", method: text(r.method) || (r.account_id ? methodForAccount(r.account_id) : "Cash"), reference: text(r.reference_no), status: r.status === "pending" ? "Pending" : "Paid", ...who(r),
    }),
    toApi: u => {
        const acctId = u.accountId ? Number(u.accountId) : accountFor(u.method);
        const resolvedMethod = u.accountId ? methodForAccount(u.accountId) : (orNull(u.method) || "Cash");
        return {
            expense_id: dbId(expenses, u.expenseId), payee: u.payee, amount: num(u.amount), payment_date: u.date, method: resolvedMethod, account_id: acctId,
            reference_no: orNull(u.reference), status: u.status === "Pending" ? "pending" : "paid",
        };
    },
});

/** Table student_discounts (Pricing Engine → Students). */
export const awards = new RemoteStore<RemoteRow>({
    resource: "student-discounts",
    deps: () => [students, schemes, teachers, staff],
    toUi: r => ({
        id: String(r.id), studentId: ui(students, r.student_id), schemeId: String(r.discount_scheme_id), type: schemes.byApi(r.discount_scheme_id)?.type || "",
        mode: r.mode === "fixed" ? "Fixed" : "Percentage", value: num(r.value), appliesTo: Array.isArray(r.applies_to) ? r.applies_to.map(String) : [],
        startDate: day(r.start_date), endDate: day(r.end_date), linkedStaffId: employeeUi(r.linked_staff_id), note: text(r.note), status: r.status === "ended" ? "Ended" : "Active",
        assignedBy: text(r.assigned_by_user?.name) || "System", assignedAt: text(r.created_at), endedBy: text(r.ended_by_user?.name) || undefined, endedAt: text(r.ended_at) || undefined,
    }),
    toApi: u => ({
        student_id: dbId(students, u.studentId), discount_scheme_id: Number(u.schemeId), mode: lower(u.mode) || "percentage", value: num(u.value), applies_to: u.appliesTo || [],
        start_date: u.startDate, end_date: orNull(u.endDate), linked_staff_id: employeeDb(u.linkedStaffId), note: orNull(u.note), status: u.status === "Ended" ? "ended" : "active",
    }),
});
