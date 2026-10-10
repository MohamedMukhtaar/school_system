import { ReportDef } from "../types";
import { sum, money2, moneyCols } from "../shared";

/** HR: employees and payroll reports. */
export const HR_REPORTS: ReportDef[] = [
    {
        slug: "employee-list",
        title: "Employee List",
        category: "HR",
        icon: "users",
        description: "Teachers and staff with role, contacts and status.",
        filters: ["employee"],
        build: (ctx, f) => {
            const rows = ctx.employees.filter(
                e => !f.employee || e.id === f.employee,
            );
            return {
                kpis: [
                    { label: "Employees", value: rows.length },
                    { label: "Teachers", value: rows.filter(r => r.kind === "Teacher").length, tone: "green" },
                    { label: "Staff", value: rows.filter(r => r.kind === "Staff").length, tone: "blue" },
                    { label: "Inactive", value: rows.filter(r => r.status !== "Active").length, tone: "violet" },
                ],
                charts: [],
                columns: [
                    { key: "id", header: "Employee ID" },
                    { key: "name", header: "Name", render: (r: any) => <b>{r.name}</b> },
                    { key: "kind", header: "Type" },
                    { key: "role", header: "Role" },
                    { key: "phone", header: "Phone" },
                    { key: "email", header: "Email" },
                    { key: "joinDate", header: "Joined" },
                    { key: "status", header: "Status" },
                ],
                rows,
            };
        },
    },
    {
        slug: "payroll-summary",
        title: "Payroll Summary",
        category: "HR",
        icon: "money",
        description: "Payroll totals for teachers and staff for the selected months.",
        filters: ["from", "to"],
        build: (ctx, f) => {
            const lines = ctx.payrollIn(f);
            const rows = [...new Set(lines.map(l => l.kind))].map(kind => {
                const list = lines.filter(l => l.kind === kind);
                return {
                    id: kind,
                    kind,
                    employees: new Set(list.map(l => l.employeeId)).size,
                    basic: sum(list, "basic"),
                    allowances: sum(list, "allowances"),
                    deductions: sum(list, "deductions"),
                    net: sum(list, "net"),
                    paid: list.filter(l => l.status === "Paid").reduce((a, l) => a + l.net, 0),
                };
            });
            return {
                kpis: [
                    { label: "Gross Payroll", value: money2(sum(lines, "basic") + sum(lines, "allowances")) },
                    { label: "Deductions", value: money2(sum(lines, "deductions")), tone: "violet" },
                    { label: "Net Payroll", value: money2(sum(lines, "net")), tone: "green" },
                    {
                        label: "Unpaid",
                        value: money2(lines.filter(l => l.status !== "Paid").reduce((a, l) => a + l.net, 0)),
                        tone: "blue",
                    },
                ],
                charts: [],
                columns: [
                    { key: "kind", header: "Employee Type", render: (r: any) => <b>{r.kind}</b> },
                    { key: "employees", header: "Employees" },
                    ...moneyCols(
                        ["basic", "Basic"],
                        ["allowances", "Allowances"],
                        ["deductions", "Deductions"],
                        ["net", "Net Pay"],
                        ["paid", "Paid"],
                    ),
                ],
                rows,
            };
        },
    },
    {
        slug: "salary-payments",
        title: "Salary Payments",
        category: "HR",
        icon: "check",
        description: "Salaries paid to employees in the selected period.",
        filters: ["from", "to", "employee"],
        build: (ctx, f) => {
            const rows = ctx
                .payrollIn(f)
                .filter(l => l.status === "Paid" && (!f.employee || l.employeeId === f.employee));
            return {
                kpis: [
                    { label: "Payments", value: rows.length },
                    { label: "Total Paid", value: money2(sum(rows, "net")), tone: "green" },
                    { label: "Employees Paid", value: new Set(rows.map(r => r.employeeId)).size, tone: "blue" },
                ],
                charts: [],
                columns: [
                    { key: "id", header: "Payroll ID" },
                    { key: "date", header: "Paid On" },
                    { key: "period", header: "Period" },
                    { key: "name", header: "Employee", render: (r: any) => <b>{r.name}</b> },
                    { key: "role", header: "Role" },
                    { key: "method", header: "Method" },
                    ...moneyCols(["net", "Amount"]),
                ],
                rows,
            };
        },
    },
    {
        slug: "payroll-employee-detail",
        title: "Payroll Employee Detail",
        category: "HR",
        icon: "file",
        description: "Salary breakdown per month for each employee.",
        filters: ["from", "to", "employee"],
        build: (ctx, f) => {
            const rows = ctx.payrollIn(f).filter(l => !f.employee || l.employeeId === f.employee);
            return {
                kpis: [
                    { label: "Entries", value: rows.length },
                    { label: "Basic", value: money2(sum(rows, "basic")) },
                    { label: "Allowances", value: money2(sum(rows, "allowances")), tone: "green" },
                    { label: "Net Pay", value: money2(sum(rows, "net")), tone: "blue" },
                ],
                charts: [],
                columns: [
                    { key: "period", header: "Period" },
                    { key: "name", header: "Employee", render: (r: any) => <b>{r.name}</b> },
                    { key: "role", header: "Role" },
                    ...moneyCols(
                        ["basic", "Basic"],
                        ["allowances", "Allowances"],
                        ["deductions", "Deductions"],
                        ["net", "Net Pay"],
                    ),
                    { key: "status", header: "Status" },
                ],
                rows,
                sort: { key: "period", dir: "asc" },
            };
        },
    },
    {
        slug: "payroll-by-month",
        title: "Payroll by Month",
        category: "HR",
        icon: "calendar",
        description: "Monthly payroll totals.",
        filters: ["from", "to"],
        build: (ctx, f) => {
            const lines = ctx.payrollIn(f);
            const rows = [...new Set(lines.map(l => l.period))].sort().map(period => {
                const list = lines.filter(l => l.period === period);
                return {
                    id: period,
                    period,
                    employees: list.length,
                    gross: sum(list, "basic") + sum(list, "allowances"),
                    deductions: sum(list, "deductions"),
                    net: sum(list, "net"),
                    paid: list.filter(l => l.status === "Paid").reduce((a, l) => a + l.net, 0),
                };
            });
            return {
                kpis: [
                    { label: "Months", value: rows.length },
                    { label: "Net Payroll", value: money2(sum(rows, "net")), tone: "green" },
                    { label: "Paid", value: money2(sum(rows, "paid")), tone: "blue" },
                ],
                charts: [],
                columns: [
                    { key: "period", header: "Month", render: (r: any) => <b>{r.period}</b> },
                    { key: "employees", header: "Employees" },
                    ...moneyCols(
                        ["gross", "Gross"],
                        ["deductions", "Deductions"],
                        ["net", "Net Pay"],
                        ["paid", "Paid"],
                    ),
                ],
                rows,
            };
        },
    },
];
