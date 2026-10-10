import { totalsByAccount, inRange, signedBalance } from "../../../lib/ledger";
import { ReportDef } from "../types";
import { sum, money2, moneyCols } from "../shared";

/** Financial: account statement, trial balance and general ledger reports. */
export const LEDGERS_REPORTS: ReportDef[] = [
    {
        slug: "account-statement",
        title: "Account Statement",
        category: "Financial",
        icon: "logs",
        description: "Every movement on one account with a running balance.",
        filters: ["account", "from", "to"],
        build: (ctx, f) => {
            const account = f.account || ctx.defaultAccount;
            const all = ctx.ledger.filter(l => l.account === account);
            const type = all[0]?.type || "Asset";
            const opening = all
                .filter(l => f.from && l.date < f.from)
                .reduce((a, l) => a + signedBalance(type, l.debit, l.credit), 0);
            let running = opening;
            const rows = [
                {
                    id: "opening",
                    date: f.from || "",
                    ref: "",
                    description: "Opening balance",
                    debit: 0,
                    credit: 0,
                    balance: opening,
                },
                ...all
                    .filter(l => inRange(l.date, f.from, f.to))
                    .map(l => {
                        running += signedBalance(type, l.debit, l.credit);
                        return {
                            id: l.id,
                            date: l.date,
                            ref: l.ref,
                            description: l.description,
                            debit: l.debit,
                            credit: l.credit,
                            balance: running,
                        };
                    }),
            ];
            return {
                kpis: [
                    { label: "Account", value: account },
                    { label: "Opening", value: money2(opening) },
                    { label: "Closing", value: money2(running), tone: "green" },
                ],
                charts: [],
                columns: [
                    { key: "date", header: "Date" },
                    { key: "ref", header: "Ref" },
                    { key: "description", header: "Description" },
                    ...moneyCols(["debit", "Debit"], ["credit", "Credit"], ["balance", "Balance"]),
                ],
                rows,
            };
        },
    },
    {
        slug: "trial-balance",
        title: "Trial Balance",
        category: "Financial",
        icon: "sort",
        description: "Debit and credit balance of every account on a date.",
        filters: ["to"],
        build: (ctx, f) => {
            const rows = totalsByAccount(ctx.ledger.filter(l => inRange(l.date, "", f.to))).map(t => {
                const net = t.debit - t.credit;
                return {
                    id: t.account,
                    account: t.account,
                    type: t.type,
                    debit: net > 0 ? net : 0,
                    credit: net < 0 ? -net : 0,
                };
            });
            const debit = sum(rows, "debit"),
                credit = sum(rows, "credit");
            return {
                kpis: [
                    { label: "Total Debit", value: money2(debit) },
                    { label: "Total Credit", value: money2(credit), tone: "green" },
                    {
                        label: "Difference",
                        value: money2(Math.abs(debit - credit)),
                        tone: Math.abs(debit - credit) < 0.01 ? "blue" : "violet",
                    },
                ],
                charts: [],
                columns: [
                    { key: "account", header: "Account", render: (r: any) => <b>{r.account}</b> },
                    { key: "type", header: "Type" },
                    ...moneyCols(["debit", "Debit"], ["credit", "Credit"]),
                ],
                rows,
            };
        },
    },
    {
        slug: "general-ledger",
        title: "General Ledger",
        category: "Financial",
        icon: "book",
        description: "All journal lines for the period.",
        filters: ["from", "to", "account"],
        build: (ctx, f) => {
            const rows = ctx.ledger.filter(
                l => inRange(l.date, f.from, f.to) && (!f.account || l.account === f.account),
            );
            return {
                kpis: [
                    { label: "Lines", value: rows.length },
                    { label: "Total Debit", value: money2(sum(rows, "debit")) },
                    { label: "Total Credit", value: money2(sum(rows, "credit")), tone: "green" },
                ],
                charts: [],
                columns: [
                    { key: "date", header: "Date" },
                    { key: "ref", header: "Ref" },
                    { key: "account", header: "Account", render: (r: any) => <b>{r.account}</b> },
                    { key: "description", header: "Description" },
                    ...moneyCols(["debit", "Debit"], ["credit", "Credit"]),
                ],
                rows,
            };
        },
    },
];
