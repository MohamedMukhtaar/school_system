import { statementTotals } from "../../../lib/studentAccount";
import { inRange } from "../../../lib/ledger";
import { ReportDef } from "../types";
import { sum, money2, moneyCols } from "../shared";

/** Fees: student financial statement reports. */
export const STUDENT_STATEMENT_REPORTS: ReportDef[] = [
    {
        slug: "student-statement",
        title: "Student Financial Statement",
        category: "Fees",
        icon: "file",
        description: "Every charge, discount and payment for a student with a running balance.",
        filters: ["student", "from", "to"],
        build: (ctx, f) => {
            const fmt = (n: number) => (n ? money2(n) : "—");
            if (!f.student) {
                // All: one line per student with their account totals
                const rows = ctx.students
                    .filter(s => s.status === "Active")
                    .map(s => {
                        const t = statementTotals(ctx.statement(s).filter(l => inRange(l.date, "", f.to)));
                        return {
                            id: s.id,
                            name: s.name,
                            className: ctx.className(s.classId),
                            guardian: s.guardian,
                            phone: s.phone,
                            ...t,
                        };
                    });
                return {
                    kpis: [
                        { label: "Students", value: rows.length },
                        { label: "Charged", value: money2(sum(rows, "charges")) },
                        { label: "Discounts", value: money2(sum(rows, "discounts")), tone: "blue" },
                        { label: "Paid", value: money2(sum(rows, "paid")), tone: "green" },
                        { label: "Balance Due", value: money2(sum(rows, "balance")), tone: "violet" },
                    ],
                    charts: [],
                    columns: [
                        { key: "id", header: "Admission No" },
                        { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> },
                        { key: "className", header: "Class" },
                        { key: "guardian", header: "Guardian" },
                        { key: "phone", header: "Phone" },
                        ...moneyCols(
                            ["charges", "Charged"],
                            ["discounts", "Discounts"],
                            ["paid", "Paid"],
                            ["balance", "Balance"],
                        ),
                    ],
                    rows,
                    sort: { key: "balance", dir: "desc" },
                };
            }
            const student = ctx.students.find(s => s.id === f.student);
            const all = student ? ctx.statement(student) : [];
            const before = all.filter(l => f.from && l.date < f.from);
            const opening = before.reduce((a, l) => a + l.debit - l.credit, 0);
            let running = opening;
            const period = all.filter(l => inRange(l.date, f.from, f.to));
            const rows = [
                ...(f.from
                    ? [
                          {
                              id: "opening",
                              date: f.from,
                              ref: "",
                              description: "Opening balance",
                              debit: 0,
                              credit: 0,
                              balance: opening,
                          },
                      ]
                    : []),
                ...period.map(l => {
                    running += l.debit - l.credit;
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
            const t = statementTotals(period);
            const shortDate = (d: string) =>
                new Date(`${d}T00:00:00`).toLocaleDateString("en-US", {
                    month: "short",
                    day: "2-digit",
                    year: "numeric",
                });
            return {
                kpis: [
                    { label: "Student", value: student ? `${student.name} (${student.id})` : "—" },
                    { label: "Class", value: student ? ctx.className(student.classId) : "—" },
                    { label: "Opening Balance", value: money2(opening) },
                    { label: "Charges", value: money2(t.charges) },
                    { label: "Discounts", value: money2(t.discounts), tone: "blue" },
                    { label: "Paid", value: money2(t.paid), tone: "green" },
                    {
                        label: running > 0 ? "Balance Due" : running < 0 ? "Credit" : "Balance",
                        value: money2(Math.abs(running)),
                        tone: "violet",
                    },
                ],
                charts: [],
                columns: [
                    { key: "date", header: "Date", render: (r: any) => (r.date ? shortDate(r.date) : "") },
                    { key: "ref", header: "Reference", render: (r: any) => r.ref || "—" },
                    {
                        key: "description",
                        header: "Description",
                        render: (r: any) => (r.id === "opening" ? <b>{r.description}</b> : r.description),
                    },
                    {
                        key: "debit",
                        header: "Debit",
                        align: "right",
                        value: (r: any) => r.debit,
                        render: (r: any) => fmt(r.debit),
                    },
                    {
                        key: "credit",
                        header: "Credit",
                        align: "right",
                        value: (r: any) => r.credit,
                        render: (r: any) => fmt(r.credit),
                    },
                    {
                        key: "balance",
                        header: "Balance",
                        align: "right",
                        value: (r: any) => r.balance,
                        render: (r: any) => <b>{money2(r.balance)}</b>,
                    },
                ],
                rows,
            };
        },
    },
];
