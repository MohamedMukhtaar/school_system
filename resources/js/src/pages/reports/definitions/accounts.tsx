import { statementTotals } from "../../../lib/studentAccount";
import { totalsByAccount, inRange, isCashAccount } from "../../../lib/ledger";
import { FilterKey, ReportDef } from "../types";
import { sum, money2, moneyCols } from "../shared";

/** Financial: account balances, expenses, receivables and payables reports. */
export const ACCOUNTS_REPORTS: ReportDef[] = [
    {
        slug: "account-balances",
        title: "Account Balances",
        category: "Financial",
        icon: "wallet",
        description: "Balance of every cash, wallet and bank account on a date.",
        filters: ["to"],
        build: (ctx, f) => {
            const rows = totalsByAccount(
                ctx.ledger.filter(l => inRange(l.date, "", f.to) && isCashAccount(l.account, l.type)),
            ).map(t => ({ id: t.account, ...t }));
            return {
                kpis: [
                    { label: "Accounts", value: rows.length },
                    { label: "Total Balance", value: money2(sum(rows, "balance")), tone: "green" },
                ],
                charts: [],
                columns: [
                    { key: "account", header: "Account", render: (r: any) => <b>{r.account}</b> },
                    ...moneyCols(["debit", "Money In"], ["credit", "Money Out"], ["balance", "Balance"]),
                ],
                rows,
            };
        },
    },
    {
        slug: "expense-summary",
        title: "Expense Summary",
        category: "Financial",
        icon: "money",
        description: "Approved expenses by charge for the period.",
        filters: ["from", "to", "charge"],
        build: (ctx, f) => {
            const list = ctx.expenses.filter(
                e =>
                    e.status === "Approved" &&
                    inRange(String(e.date), f.from, f.to) &&
                    (!f.charge || e.chargeId === f.charge),
            );
            const rows = ctx.expenseCharges
                .map(c => {
                    const items = list.filter(e => e.chargeId === c.id);
                    return {
                        id: c.id,
                        charge: String(c.name),
                        category: String(c.category),
                        count: items.length,
                        amount: items.reduce((a, e) => a + Number(e.amount), 0),
                    };
                })
                .filter(r => r.count);
            return {
                kpis: [
                    { label: "Expenses", value: list.length },
                    { label: "Total", value: money2(sum(rows, "amount")), tone: "violet" },
                ],
                charts: [],
                columns: [
                    { key: "charge", header: "Charge", render: (r: any) => <b>{r.charge}</b> },
                    { key: "category", header: "Category" },
                    { key: "count", header: "Count" },
                    ...moneyCols(["amount", "Amount"]),
                ],
                rows,
                sort: { key: "amount", dir: "desc" },
            };
        },
    },
    {
        slug: "accounts-receivable",
        title: "Accounts Receivable",
        category: "Financial",
        icon: "users",
        description: "Fees owed by students.",
        filters: ["class"],
        build: (ctx, f) => {
            const rows = ctx.students
                .filter(s => s.status === "Active" && (!f.class || s.classId === f.class))
                .map(s => ({ s, t: statementTotals(ctx.statement(s)) }))
                .filter(r => r.t.balance > 0.001)
                .map(({ s, t }) => ({
                    id: s.id,
                    name: s.name,
                    class: ctx.className(s.classId),
                    guardian: s.guardian,
                    phone: s.phone,
                    billed: t.charges - t.discounts,
                    paid: t.paid,
                    balance: t.balance,
                }));
            return {
                kpis: [
                    { label: "Students Owing", value: rows.length },
                    { label: "Total Receivable", value: money2(sum(rows, "balance")), tone: "violet" },
                ],
                charts: [],
                columns: [
                    { key: "id", header: "Admission No" },
                    { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> },
                    { key: "class", header: "Class" },
                    { key: "guardian", header: "Guardian" },
                    { key: "phone", header: "Phone" },
                    ...moneyCols(["billed", "Billed"], ["paid", "Paid"], ["balance", "Balance"]),
                ],
                rows,
                sort: { key: "balance", dir: "desc" },
            };
        },
    },
    {
        slug: "accounts-payable",
        title: "Accounts Payable",
        category: "Financial",
        icon: "alert",
        description: "Approved expenses and salaries not yet paid.",
        filters: [],
        build: ctx => {
            const expenses = ctx.expenses
                .filter(e => e.status === "Approved")
                .map(e => {
                    const paid = ctx.expensePayments
                        .filter(p => p.expenseId === e.id && p.status !== "Inactive")
                        .reduce((a, p) => a + Number(p.amount), 0);
                    return {
                        id: String(e.id),
                        type: "Expense",
                        payee: String(e.title),
                        date: String(e.date),
                        amount: Number(e.amount),
                        paid,
                        balance: Number(e.amount) - paid,
                    };
                });
            const salaries = ctx
                .payrollIn({ from: "", to: "" } as Record<FilterKey, string>)
                .filter(l => l.status !== "Paid")
                .map(l => ({
                    id: l.id,
                    type: "Salary",
                    payee: l.name,
                    date: l.date,
                    amount: l.net,
                    paid: 0,
                    balance: l.net,
                }));
            const rows = [...expenses, ...salaries].filter(r => r.balance > 0.001);
            return {
                kpis: [
                    { label: "Unpaid Items", value: rows.length },
                    { label: "Total Payable", value: money2(sum(rows, "balance")), tone: "violet" },
                ],
                charts: [],
                columns: [
                    { key: "id", header: "Ref" },
                    { key: "type", header: "Type" },
                    { key: "payee", header: "Payee / Item", render: (r: any) => <b>{r.payee}</b> },
                    { key: "date", header: "Date" },
                    ...moneyCols(["amount", "Amount"], ["paid", "Paid"], ["balance", "Balance"]),
                ],
                rows,
                sort: { key: "date", dir: "asc" },
            };
        },
    },
];
