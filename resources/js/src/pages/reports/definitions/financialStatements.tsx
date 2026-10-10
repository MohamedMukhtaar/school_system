import {
    totalsByAccount,
    inRange,
    isCashAccount,
    AccountType,
    LedgerLine,
    AR,
    AP,
    SALARIES_PAYABLE,
    RETAINED,
} from "../../../lib/ledger";
import { ReportDef } from "../types";
import { money2, moneyCols } from "../shared";

/** Financial: balance sheet, income & expenditure and cash flow reports. */
export const FINANCIAL_STATEMENTS_REPORTS: ReportDef[] = [
    {
        slug: "balance-sheet",
        title: "Balance Sheet",
        category: "Financial",
        icon: "file",
        description: "Assets, liabilities and equity on a date.",
        filters: ["to"],
        build: (ctx, f) => {
            const totals = totalsByAccount(ctx.ledger.filter(l => inRange(l.date, "", f.to)));
            const surplus =
                totals.filter(t => t.type === "Income").reduce((a, t) => a + t.balance, 0) -
                totals.filter(t => t.type === "Expense").reduce((a, t) => a + t.balance, 0);
            const section = (type: AccountType) =>
                totals
                    .filter(t => t.type === type)
                    .map(t => ({
                        id: `${type}-${t.account}`,
                        section: type === "Asset" ? "Assets" : type === "Liability" ? "Liabilities" : "Equity",
                        account: t.account,
                        amount: t.balance,
                    }));
            const rows = [
                ...section("Asset"),
                ...section("Liability"),
                ...section("Equity"),
                { id: "surplus", section: "Equity", account: RETAINED, amount: surplus },
            ];
            const assets = rows.filter(r => r.section === "Assets").reduce((a, r) => a + r.amount, 0),
                liabilities = rows.filter(r => r.section === "Liabilities").reduce((a, r) => a + r.amount, 0),
                equity = rows.filter(r => r.section === "Equity").reduce((a, r) => a + r.amount, 0);
            return {
                kpis: [
                    { label: "Total Assets", value: money2(assets) },
                    { label: "Total Liabilities", value: money2(liabilities), tone: "violet" },
                    { label: "Total Equity", value: money2(equity), tone: "green" },
                    { label: "Liabilities + Equity", value: money2(liabilities + equity), tone: "blue" },
                ],
                charts: [],
                columns: [
                    { key: "section", header: "Section", render: (r: any) => <b>{r.section}</b> },
                    { key: "account", header: "Account" },
                    ...moneyCols(["amount", "Amount"]),
                ],
                rows,
            };
        },
    },
    {
        slug: "income-expenditure",
        title: "Income & Expenditure",
        category: "Financial",
        icon: "chart",
        description: "Income against expenses for the period (the school's profit and loss).",
        filters: ["from", "to"],
        build: (ctx, f) => {
            const totals = totalsByAccount(ctx.ledger.filter(l => inRange(l.date, f.from, f.to))).filter(
                t => t.type === "Income" || t.type === "Expense",
            );
            const income = totals.filter(t => t.type === "Income").reduce((a, t) => a + t.balance, 0),
                expense = totals.filter(t => t.type === "Expense").reduce((a, t) => a + t.balance, 0);
            return {
                kpis: [
                    { label: "Income", value: money2(income), tone: "green" },
                    { label: "Expenditure", value: money2(expense), tone: "violet" },
                    {
                        label: income >= expense ? "Surplus" : "Deficit",
                        value: money2(Math.abs(income - expense)),
                        tone: "blue",
                    },
                ],
                charts: [],
                columns: [
                    { key: "type", header: "Type", render: (r: any) => <b>{r.type}</b> },
                    { key: "account", header: "Account" },
                    ...moneyCols(["balance", "Amount"]),
                ],
                rows: totals.map(t => ({ id: t.account, ...t })),
            };
        },
    },
    {
        slug: "cash-flow",
        title: "Cash Flow Statement",
        category: "Financial",
        icon: "refresh",
        description: "Money received and paid out in the period, with opening and closing cash.",
        filters: ["from", "to"],
        build: (ctx, f) => {
            const cash = (l: LedgerLine) => isCashAccount(l.account, l.type);
            const opening = ctx.ledger
                .filter(l => cash(l) && f.from && l.date < f.from)
                .reduce((a, l) => a + l.debit - l.credit, 0);
            // group cash movements by the other side of each entry (transfers between money accounts cancel out)
            const groups = new Map<string, number>();
            ctx.ledger
                .filter(l => inRange(l.date, f.from, f.to) && !cash(l))
                .forEach(l => {
                    const pair = ctx.ledger.find(
                        o => o.ref === l.ref && o.id.slice(0, -1) === l.id.slice(0, -1) && o.id !== l.id,
                    );
                    if (!pair || !cash(pair)) return;
                    const label =
                        l.account === AR
                            ? "Fees received (tuition)"
                            : l.account === AP
                              ? "Expenses paid"
                              : l.account === SALARIES_PAYABLE
                                ? "Salaries paid"
                                : l.account;
                    groups.set(label, (groups.get(label) || 0) + (pair.debit - pair.credit));
                });
            const rows = [...groups.entries()].map(([item, amount]) => ({
                id: item,
                flow: amount >= 0 ? "Inflow" : "Outflow",
                item,
                amount,
            }));
            const inflow = rows.filter(r => r.amount > 0).reduce((a, r) => a + r.amount, 0),
                outflow = -rows.filter(r => r.amount < 0).reduce((a, r) => a + r.amount, 0);
            return {
                kpis: [
                    { label: "Opening Cash", value: money2(opening) },
                    { label: "Cash In", value: money2(inflow), tone: "green" },
                    { label: "Cash Out", value: money2(outflow), tone: "violet" },
                    { label: "Closing Cash", value: money2(opening + inflow - outflow), tone: "blue" },
                ],
                charts: [],
                columns: [
                    { key: "flow", header: "Flow", render: (r: any) => <b>{r.flow}</b> },
                    { key: "item", header: "Item" },
                    ...moneyCols(["amount", "Amount"]),
                ],
                rows: rows.sort((a, b) => b.amount - a.amount),
            };
        },
    },
];
