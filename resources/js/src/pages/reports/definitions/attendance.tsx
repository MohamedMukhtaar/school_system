import { pct } from "../../../lib/analytics";
import { studentMetrics } from "../../../lib/schoolData";
import { ReportDef } from "../types";
import { statusPill, filterClasses, filterStudents } from "../shared";

/** Attendance reports. */
export const ATTENDANCE_REPORTS: ReportDef[] = [
    {
        slug: "attendance-summary",
        title: "Attendance Summary",
        category: "Attendance",
        icon: "calendar",
        description: "Attendance rate, absences and late arrivals per class for the term.",
        filters: ["level", "gender"],
        build: (ctx, f) => {
            const rows = filterClasses(ctx, f)
                .map(c => {
                    const list = ctx.students
                        .filter(
                            s => s.classId === c.id && s.status === "Active" && (!f.gender || s.gender === f.gender),
                        )
                        .map(studentMetrics);
                    const days = list.reduce((a, m) => a + m.schoolDays, 0);
                    return {
                        id: c.id,
                        name: c.name,
                        students: list.length,
                        present: list.reduce((a, m) => a + m.present, 0),
                        absent: list.reduce((a, m) => a + m.absent, 0),
                        late: list.reduce((a, m) => a + m.late, 0),
                        rate: (list.reduce((a, m) => a + m.present, 0) / Math.max(1, days)) * 100,
                        chronic: list.filter(m => m.rate < 85).length,
                    };
                })
                .filter(r => r.students);
            const present = rows.reduce((a, r) => a + r.present, 0),
                absent = rows.reduce((a, r) => a + r.absent, 0);
            return {
                kpis: [
                    {
                        label: "Attendance Rate",
                        value: pct((present / Math.max(1, present + absent)) * 100),
                        hint: "Term to date",
                    },
                    { label: "Student-days Present", value: present.toLocaleString(), tone: "green" },
                    { label: "Student-days Absent", value: absent.toLocaleString(), tone: "violet" },
                    {
                        label: "Chronic Absentees",
                        value: rows.reduce((a, r) => a + r.chronic, 0),
                        hint: "Below 85%",
                        tone: "blue",
                    },
                ],
                charts: [
                    {
                        title: "Attendance Rate by Class",
                        kind: "bar",
                        items: rows.map(r => ({ label: r.name, value: r.rate, tone: r.rate < 88 ? "warn" : "good" })),
                        max: 100,
                        suffix: "%",
                        decimals: 1,
                    },
                    {
                        title: "Present vs Absent",
                        kind: "donut",
                        items: [
                            { label: "Present", value: present },
                            { label: "Absent", value: absent },
                        ],
                        center: pct((present / Math.max(1, present + absent)) * 100, 0),
                        caption: "Present",
                    },
                ],
                columns: [
                    { key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> },
                    { key: "students", header: "Students", align: "center" },
                    { key: "present", header: "Present Days", align: "center" },
                    { key: "absent", header: "Absent Days", align: "center" },
                    { key: "late", header: "Late", align: "center" },
                    {
                        key: "rate",
                        header: "Rate",
                        value: (r: any) => Number(r.rate.toFixed(1)),
                        render: (r: any) => pct(r.rate),
                    },
                    { key: "chronic", header: "Chronic Absentees", align: "center" },
                ],
                rows,
            };
        },
    },
    {
        slug: "chronic-absence",
        title: "Chronic Absence",
        category: "Attendance",
        icon: "alert",
        description: "Students below 85% attendance with guardian contacts for follow-up.",
        filters: ["class", "level", "gender"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f, true)
                .map(s => ({ ...s, m: studentMetrics(s) }))
                .filter(s => s.m.rate < 85);
            return {
                kpis: [
                    { label: "Chronically Absent", value: rows.length },
                    { label: "Below 75%", value: rows.filter(r => r.m.rate < 75).length, tone: "violet" },
                    { label: "Days Missed", value: rows.reduce((a, r) => a + r.m.absent, 0), tone: "blue" },
                    {
                        label: "Share of Students",
                        value: pct((rows.length / Math.max(1, filterStudents(ctx, f, true).length)) * 100, 0),
                        tone: "green",
                    },
                ],
                charts: [
                    {
                        title: "By Class",
                        kind: "bar",
                        items: ctx.classes
                            .map(c => ({
                                label: c.name,
                                value: rows.filter(r => r.classId === c.id).length,
                                tone: "bad" as const,
                            }))
                            .filter(i => i.value),
                    },
                ],
                columns: [
                    { key: "id", header: "Admission No" },
                    { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> },
                    { key: "classId", header: "Class", value: (r: any) => ctx.className(r.classId) },
                    { key: "present", header: "Present", value: (r: any) => r.m.present },
                    { key: "absent", header: "Absent", value: (r: any) => r.m.absent },
                    {
                        key: "rate",
                        header: "Rate",
                        value: (r: any) => Number(r.m.rate.toFixed(1)),
                        render: (r: any) => statusPill(pct(r.m.rate), r.m.rate < 75, r.m.rate >= 75),
                    },
                    { key: "guardian", header: "Guardian" },
                    { key: "phone", header: "Phone" },
                ],
                rows,
                sort: { key: "rate", dir: "asc" },
            };
        },
    },
];
