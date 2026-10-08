/* School general ledger, derived from the records the system already keeps:
   fee billing and receipts, other income, transfers, expenses, expense payments and payroll.
   Every financial report (balance sheet, trial balance, statements…) is built from these lines,
   so they always agree with each other. */
import type { Rec, SchoolClass, Student } from "./schoolData";
import { studentStatement } from "./studentAccount";
import { Account as MoneyAccount, Income as OtherIncome, Transfer } from "../pages/settings/settingsData";
import { accounts as accountStore, incomes as incomeStore, transfers as transferStore } from "./remoteCollections";

export type AccountType = "Asset" | "Liability" | "Equity" | "Income" | "Expense";
export type LedgerLine = { id: string; date: string; ref: string; account: string; type: AccountType; description: string; debit: number; credit: number };
export type LedgerData = { students: Student[]; classes: SchoolClass[]; feeStructure: Rec[]; studentCharges: Rec[]; feePayments: Rec[]; expenses: Rec[]; expenseCharges: Rec[]; expensePayments: Rec[]; payroll: Rec[]; employeeName: (id: string) => string };

export const AR = "Accounts Receivable – Fees";
export const AP = "Accounts Payable – Suppliers";
export const SALARIES_PAYABLE = "Salaries Payable";
export const DEDUCTIONS_PAYABLE = "Payroll Deductions Payable";
export const SALARIES = "Salaries & Wages";
export const OPENING_EQUITY = "Opening Balance Equity";
export const RETAINED = "Accumulated Surplus";
export const DISCOUNTS = "Fee Discounts & Scholarships";
export const TAX_PAYABLE = "Tax Payable";

/** Payment methods recorded on receipts map onto money accounts. */
const METHOD_ACCOUNTS: Record<string, string> = { Cash: "Cash on Hand", "EVC Plus": "EVC Plus Wallet", "Bank Transfer": "Bank Account" };
export const methodAccount = (method: unknown) => METHOD_ACCOUNTS[String(method)] || "Cash on Hand";

export const moneyAccountName = (a: MoneyAccount) => a.number ? `${a.institution} – ${a.number}` : a.institution;

const periodEnd = (period: string) => { const [y, m] = period.split("-").map(Number); return y && m ? new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) : period; };
const n = (value: unknown) => Number(value) || 0;

export function buildLedger(data: LedgerData): LedgerLine[] {
    const lines: LedgerLine[] = [];
    let seq = 0;
    const post = (date: string, ref: string, description: string, debit: [string, AccountType], credit: [string, AccountType], amount: number) => {
        if (!(amount > 0) || !date) return;
        const id = `L${++seq}`;
        lines.push({ id: `${id}D`, date, ref, account: debit[0], type: debit[1], description, debit: amount, credit: 0 });
        lines.push({ id: `${id}C`, date, ref, account: credit[0], type: credit[1], description, debit: 0, credit: amount });
    };

    // money accounts set up in Settings → Payment Configurations
    // money accounts, transfers and other income are saved in the database (Settings → Payment Configurations)
    const accounts = accountStore.peek() as unknown as MoneyAccount[];
    const transfers = transferStore.peek() as unknown as Transfer[];
    const incomes = incomeStore.peek() as unknown as OtherIncome[];
    const accName = (id: string) => { const a = accounts.find(x => x.id === id); return a ? moneyAccountName(a) : "Cash on Hand"; };
    accounts.forEach(a => post(a.createdAt, `ACC-${a.id}`, "Opening balance", [moneyAccountName(a), "Asset"], [OPENING_EQUITY, "Equity"], n(a.opening)));
    transfers.forEach(t => post(t.date, t.ref, t.note || "Transfer between accounts", [accName(t.toId), "Asset"], [accName(t.fromId), "Asset"], n(t.amount)));
    incomes.forEach(i => post(i.date, i.ref, i.description || i.category, [accName(i.accountId), "Asset"], [`Other Income – ${i.category}`, "Income"], n(i.amount)));

    // each student's account (charges, approved discounts, tax, payments) posts to the receivable,
    // so the ledger and the Student Financial Statement always agree
    data.students.forEach(s => studentStatement(s, data).forEach(l => {
        if (l.kind === "charge") post(l.date, l.ref, `${l.description} – ${s.name}`, [AR, "Asset"], [`Fee Income – ${l.fee}`, "Income"], l.debit);
        else if (l.kind === "discount") post(l.date, l.ref, `${l.description} – ${s.name}`, [DISCOUNTS, "Expense"], [AR, "Asset"], l.credit);
        else if (l.kind === "tax") post(l.date, l.ref, `${l.description} – ${s.name}`, [AR, "Asset"], [TAX_PAYABLE, "Liability"], l.debit);
        else post(l.date, l.ref, `${l.description} – ${s.name}`, [methodAccount(data.feePayments.find(p => p.id === l.id)?.method), "Asset"], [AR, "Asset"], l.credit);
    }));

    // expenses are owed when approved, then paid
    const category = (chargeId: unknown) => String(data.expenseCharges.find(c => c.id === chargeId)?.category || "Other");
    data.expenses.filter(e => e.status === "Approved").forEach(e => post(String(e.date), String(e.id), String(e.title), [`Expense – ${category(e.chargeId)}`, "Expense"], [AP, "Liability"], n(e.amount)));
    data.expensePayments.filter(p => p.status !== "Inactive").forEach(p => post(String(p.date), String(p.id), `Paid ${p.payee}`, [AP, "Liability"], [methodAccount(p.method), "Asset"], n(p.amount)));

    // payroll: gross salary is an expense at month end; net pay is owed until paid
    data.payroll.forEach(p => {
        const date = periodEnd(String(p.period));
        const gross = n(p.basic) + n(p.allowances), deductions = n(p.deductions), net = gross - deductions;
        const who = data.employeeName(String(p.employeeId));
        post(date, String(p.id), `Salary ${p.period} – ${who}`, [SALARIES, "Expense"], [SALARIES_PAYABLE, "Liability"], net);
        post(date, String(p.id), `Deductions ${p.period} – ${who}`, [SALARIES, "Expense"], [DEDUCTIONS_PAYABLE, "Liability"], deductions);
        if (p.status === "Paid") post(date, String(p.id), `Salary paid ${p.period} – ${who}`, [SALARIES_PAYABLE, "Liability"], [methodAccount(p.method), "Asset"], net);
    });

    return lines.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id, undefined, { numeric: true }));
}

/** Debit-normal for assets and expenses, credit-normal for the rest. */
export const signedBalance = (type: AccountType, debit: number, credit: number) => type === "Asset" || type === "Expense" ? debit - credit : credit - debit;

export type AccountTotal = { account: string; type: AccountType; debit: number; credit: number; balance: number };
export function totalsByAccount(lines: LedgerLine[]): AccountTotal[] {
    const map = new Map<string, AccountTotal>();
    lines.forEach(l => {
        const row = map.get(l.account) || { account: l.account, type: l.type, debit: 0, credit: 0, balance: 0 };
        row.debit += l.debit; row.credit += l.credit;
        map.set(l.account, row);
    });
    const order: AccountType[] = ["Asset", "Liability", "Equity", "Income", "Expense"];
    return [...map.values()].map(r => ({ ...r, balance: signedBalance(r.type, r.debit, r.credit) }))
        .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.account.localeCompare(b.account));
}

export const isCashAccount = (account: string, type: AccountType) => type === "Asset" && account !== AR;
export const inRange = (date: string, from: string, to: string) => (!from || date >= from) && (!to || date <= to);
