import { money, pct } from "../../../lib/analytics";
import { studentMetrics } from "../../../lib/schoolData";
import { ReportDef } from "../types";
import { filterClasses, filterStudents } from "../shared";

/** Fees: collection and defaulters reports. */
export const FEES_REPORTS: ReportDef[] = [
    {
        slug: "fee-collection",
        title: "Fee Collection",
        category: "Fees",
        icon: "money",
        description: "Expected, collected and outstanding fees per class for the term.",
        filters: ["level"],
        build: (ctx, f) => {
            const rows = filterClasses(ctx, f)
                .map(c => {
                    const list = ctx.students
                        .filter(s => s.classId === c.id && s.status === "Active")
                        .map(studentMetrics);
                    const expected = list.reduce((a, m) => a + m.expected, 0),
                        paid = list.reduce((a, m) => a + m.paid, 0);
                    return {
                        id: c.id,
                        name: c.name,
                        students: list.length,
                        fee: list[0]?.monthlyFee || 0,
                        expected,
                        paid,
                        balance: expected - paid,
                        rate: (paid / Math.max(1, expected)) * 100,
                        cleared: list.filter(m => !m.balance).length,
                    };
                })
                .filter(r => r.students);
            const expected = rows.reduce((a, r) => a + r.expected, 0),
                paid = rows.reduce((a, r) => a + r.paid, 0);
            return {
                kpis: [
                    { label: "Expected Fees", value: money(expected), hint: "4 months, active students" },
                    { label: "Collected", value: money(paid), tone: "green" },
                    { label: "Outstanding", value: money(expected - paid), tone: "violet" },
                    { label: "Collection Rate", value: pct((paid / Math.max(1, expected)) * 100), tone: "blue" },
                ],
                charts: [
                    {
                        title: "Collection Rate by Class",
                        kind: "bar",
                        items: rows.map(r => ({
                            label: r.name,
                            value: r.rate,
                            tone: r.rate < 75 ? "bad" : r.rate < 90 ? "warn" : "good",
                        })),
                        max: 100,
                        suffix: "%",
                    },
                    {
                        title: "Collected vs Outstanding",
                        kind: "donut",
                        items: [
                            { label: "Collected", value: paid },
                            { label: "Outstanding", value: expected - paid },
                        ],
                        center: pct((paid / Math.max(1, expected)) * 100, 0),
                        caption: "Collected",
                    },
                ],
                columns: [
                    { key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> },
                    { key: "students", header: "Students", align: "center" },
                    { key: "fee", header: "Monthly Fee", render: (r: any) => money(r.fee) },
                    { key: "expected", header: "Expected", render: (r: any) => money(r.expected) },
                    { key: "paid", header: "Collected", render: (r: any) => money(r.paid) },
                    { key: "balance", header: "Outstanding", render: (r: any) => money(r.balance) },
                    {
                        key: "rate",
                        header: "Rate",
                        value: (r: any) => Number(r.rate.toFixed(1)),
                        render: (r: any) => pct(r.rate),
                    },
                    { key: "cleared", header: "Fully Paid", align: "center" },
                ],
                rows,
            };
        },
    },
    {
        slug: "fee-defaulters",
        title: "Fee Defaulters",
        category: "Fees",
        icon: "alert",
        description: "Students with outstanding balances, sorted by amount owed.",
        filters: ["class", "level", "gender"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f, true)
                .map(s => ({ ...s, m: studentMetrics(s) }))
                .filter(s => s.m.balance > 0);
            return {
                kpis: [
                    { label: "Students with Balance", value: rows.length },
                    {
                        label: "Total Outstanding",
                        value: money(rows.reduce((a, r) => a + r.m.balance, 0)),
                        tone: "violet",
                    },
                    {
                        label: "Owing 3+ Months",
                        value: rows.filter(r => r.m.balance >= r.m.monthlyFee * 3).length,
                        tone: "blue",
                    },
                    {
                        label: "Average Balance",
                        value: money(rows.reduce((a, r) => a + r.m.balance, 0) / Math.max(1, rows.length)),
                        tone: "green",
                    },
                ],
                charts: [
                    {
                        title: "Outstanding by Class",
                        kind: "bar",
                        items: ctx.classes
                            .map(c => ({
                                label: c.name,
                                value: rows.filter(r => r.classId === c.id).reduce((a, r) => a + r.m.balance, 0),
                                tone: "bad" as const,
                            }))
                            .filter(i => i.value),
                        suffix: "",
                    },
                ],
                columns: [
                    { key: "id", header: "Admission No" },
                    { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> },
                    { key: "classId", header: "Class", value: (r: any) => ctx.className(r.classId) },
                    {
                        key: "expected",
                        header: "Expected",
                        value: (r: any) => r.m.expected,
                        render: (r: any) => money(r.m.expected),
                    },
                    { key: "paid", header: "Paid", value: (r: any) => r.m.paid, render: (r: any) => money(r.m.paid) },
                    {
                        key: "balance",
                        header: "Balance",
                        value: (r: any) => r.m.balance,
                        render: (r: any) => <b className="mark-fail">{money(r.m.balance)}</b>,
                    },
                    {
                        key: "months",
                        header: "Months Owed",
                        value: (r: any) => Math.round(r.m.balance / r.m.monthlyFee),
                    },
                    { key: "guardian", header: "Guardian" },
                    { key: "phone", header: "Phone" },
                ],
                rows,
                sort: { key: "balance", dir: "desc" },
            };
        },
    },
];
