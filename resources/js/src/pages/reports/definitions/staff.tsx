import { pct } from "../../../lib/analytics";
import { DAYS, PERIODS, SchoolClass } from "../../../lib/schoolData";
import { ReportDef } from "../types";
import { statusPill, filterClasses } from "../shared";

/** Staff (HR): teacher register, workload and class allocation reports. */
export const STAFF_REPORTS: ReportDef[] = [
    {
        slug: "teacher-register",
        title: "Teacher Register",
        category: "HR",
        icon: "roles",
        description: "All teachers with subject, qualification and contacts.",
        filters: ["subject", "gender", "status"],
        build: (ctx, f) => {
            const rows = ctx.teachers.filter(
                t =>
                    (!f.subject || t.subject === f.subject) &&
                    (!f.gender || t.gender === f.gender) &&
                    (!f.status || t.status === f.status),
            );
            return {
                kpis: [
                    { label: "Teachers", value: rows.length },
                    { label: "Male", value: rows.filter(t => t.gender === "Male").length, tone: "blue" },
                    { label: "Female", value: rows.filter(t => t.gender === "Female").length, tone: "violet" },
                    { label: "Subjects", value: new Set(rows.map(t => t.subject)).size, tone: "green" },
                ],
                charts: [
                    {
                        title: "Teachers by Subject",
                        kind: "donut",
                        items: [...new Set(rows.map(t => t.subject))].map(d => ({
                            label: d,
                            value: rows.filter(t => t.subject === d).length,
                        })),
                        center: rows.length,
                        caption: "Teachers",
                    },
                ],
                columns: [
                    { key: "id", header: "Employee ID" },
                    { key: "name", header: "Name", render: (t: any) => <b>{t.name}</b> },
                    { key: "gender", header: "Gender" },
                    { key: "subject", header: "Subject" },
                    { key: "qualification", header: "Qualification" },
                    { key: "phone", header: "Phone" },
                    { key: "email", header: "Email" },
                    { key: "joinDate", header: "Joined" },
                    {
                        key: "status",
                        header: "Status",
                        render: (t: any) => statusPill(t.status, t.status === "Inactive"),
                    },
                ],
                rows,
            };
        },
    },
    {
        slug: "teacher-workload",
        title: "Teacher Workload",
        category: "HR",
        icon: "clock",
        description: "Weekly periods per teacher from the timetable, against their maximum load.",
        filters: ["subject"],
        build: (ctx, f) => {
            const rows = ctx.teachers
                .filter(
                    t =>
                        t.status === "Active" &&
                        (!f.subject || t.subject === f.subject),
                )
                .map(t => {
                    const mine = ctx.timetable.filter(s => s.teacherId === t.id);
                    return {
                        ...t,
                        periods: mine.length,
                        classes: new Set(mine.map(s => s.classId)).size,
                        load: (mine.length / t.maxPeriods) * 100,
                        perDay: DAYS.map(d => mine.filter(s => s.day === d).length).join(" / "),
                    };
                });
            return {
                kpis: [
                    { label: "Teachers", value: rows.length },
                    { label: "Total Periods", value: rows.reduce((a, r) => a + r.periods, 0), tone: "blue" },
                    { label: "Overloaded", value: rows.filter(r => r.periods > r.maxPeriods).length, tone: "violet" },
                    {
                        label: "Average Load",
                        value: pct(rows.reduce((a, r) => a + r.load, 0) / Math.max(1, rows.length), 0),
                        tone: "green",
                    },
                ],
                charts: [
                    {
                        title: "Periods per Week",
                        kind: "bar",
                        items: rows.map(r => ({
                            label: r.name,
                            value: r.periods,
                            hint: ` / ${r.maxPeriods}`,
                            tone: r.periods > r.maxPeriods ? "bad" : "good",
                        })),
                    },
                ],
                columns: [
                    { key: "id", header: "Employee ID" },
                    { key: "name", header: "Teacher", render: (r: any) => <b>{r.name}</b> },
                    { key: "subject", header: "Subject" },
                    { key: "periods", header: "Periods / Week", align: "center" },
                    { key: "maxPeriods", header: "Max", align: "center" },
                    {
                        key: "load",
                        header: "Load",
                        value: (r: any) => Number(r.load.toFixed(0)),
                        render: (r: any) => statusPill(pct(r.load, 0), r.load > 100, r.load < 50),
                    },
                    { key: "classes", header: "Classes", align: "center" },
                    { key: "perDay", header: `Per Day (${DAYS.map(d => d.slice(0, 3)).join("/")})` },
                ],
                rows,
                sort: { key: "periods", dir: "desc" },
            };
        },
    },
    {
        slug: "class-allocation",
        title: "Class Allocation",
        category: "HR",
        icon: "school",
        description: "Rooms and the subject teachers assigned to each class.",
        filters: ["level"],
        build: (ctx, f) => {
            const rows = filterClasses(ctx, f).map((c: SchoolClass) => {
                const slots = ctx.timetable.filter(s => s.classId === c.id);
                return {
                    id: c.id,
                    name: c.name,
                    room: c.room,
                    subjects: new Set(slots.map(s => s.subject)).size,
                    teachers: [...new Set(slots.map(s => ctx.teacherName(s.teacherId)))].join(", "),
                    periods: slots.length,
                    free: DAYS.length * PERIODS.filter(p => !p.isBreak).length - slots.length,
                };
            });
            return {
                kpis: [
                    { label: "Classes", value: rows.length },
                    { label: "Classes With Teachers", value: rows.filter(r => r.teachers).length, tone: "violet" },
                    { label: "Periods Scheduled", value: rows.reduce((a, r) => a + r.periods, 0), tone: "blue" },
                    { label: "Free Periods", value: rows.reduce((a, r) => a + r.free, 0), tone: "green" },
                ],
                charts: [],
                columns: [
                    { key: "id", header: "Code" },
                    { key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> },
                    { key: "room", header: "Room" },
                    { key: "subjects", header: "Subjects", align: "center" },
                    { key: "periods", header: "Periods", align: "center" },
                    { key: "free", header: "Free", align: "center" },
                    { key: "teachers", header: "Subject Teachers" },
                ],
                rows,
            };
        },
    },
];
