import { pct } from "../../../lib/analytics";
import { ACADEMIC_YEAR, Student, formatDate } from "../../../lib/schoolData";
import { ReportDef } from "../types";
import { statusPill, ageOf, filterClasses, filterStudents } from "../shared";

/** Students reports. */
export const STUDENTS_REPORTS: ReportDef[] = [
    {
        slug: "student-register",
        title: "Student Register",
        category: "Students",
        icon: "users",
        description: "Complete list of students with class, guardian and contact details.",
        filters: ["class", "level", "gender", "status"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f, !f.status);
            return {
                kpis: [
                    { label: "Students", value: rows.length },
                    { label: "Male", value: rows.filter(s => s.gender === "Male").length, tone: "blue" },
                    { label: "Female", value: rows.filter(s => s.gender === "Female").length, tone: "violet" },
                    { label: "Inactive", value: rows.filter(s => s.status === "Inactive").length, tone: "green" },
                ],
                charts: [],
                columns: [
                    { key: "id", header: "Admission No" },
                    { key: "name", header: "Student Name", render: (s: Student) => <b>{s.name}</b> },
                    { key: "classId", header: "Class", value: (s: Student) => ctx.className(s.classId) },
                    { key: "gender", header: "Gender" },
                    { key: "dob", header: "Date of Birth" },
                    { key: "guardian", header: "Guardian" },
                    { key: "phone", header: "Phone" },
                    { key: "address", header: "Address" },
                    {
                        key: "status",
                        header: "Status",
                        render: (s: Student) => statusPill(s.status, s.status === "Inactive"),
                    },
                ],
                rows,
                sort: { key: "classId", dir: "asc" },
            };
        },
    },
    {
        slug: "enrollment",
        title: "Enrollment Summary",
        category: "Students",
        icon: "school",
        description: "Class-wise enrollment, gender split and seat utilisation against capacity.",
        filters: ["level"],
        build: (ctx, f) => {
            const rows = filterClasses(ctx, f).map(c => {
                const list = ctx.students.filter(s => s.classId === c.id && s.status === "Active");
                return {
                    id: c.id,
                    name: c.name,
                    capacity: c.capacity,
                    total: list.length,
                    male: list.filter(s => s.gender === "Male").length,
                    female: list.filter(s => s.gender === "Female").length,
                    utilisation: (list.length / Math.max(1, c.capacity)) * 100,
                    teachers: [...new Set(ctx.timetable.filter(s => s.classId === c.id).map(s => ctx.teacherName(s.teacherId)))].join(", "),
                };
            });
            const total = rows.reduce((a, r) => a + r.total, 0),
                capacity = rows.reduce((a, r) => a + r.capacity, 0);
            return {
                kpis: [
                    { label: "Enrolled Students", value: total },
                    { label: "Total Capacity", value: capacity, tone: "blue" },
                    { label: "Utilisation", value: pct((total / Math.max(1, capacity)) * 100), tone: "green" },
                    { label: "Available Seats", value: capacity - total, tone: "violet" },
                ],
                charts: [
                    {
                        title: "Students per Class",
                        kind: "bar",
                        items: rows.map(r => ({ label: r.name, value: r.total, hint: ` / ${r.capacity}` })),
                    },
                    {
                        title: "Gender Split",
                        kind: "donut",
                        items: [
                            { label: "Male", value: rows.reduce((a, r) => a + r.male, 0) },
                            { label: "Female", value: rows.reduce((a, r) => a + r.female, 0) },
                        ],
                        center: total,
                        caption: "Students",
                    },
                ],
                columns: [
                    { key: "id", header: "Code" },
                    { key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> },
                    { key: "teachers", header: "Subject Teachers" },
                    { key: "male", header: "Male", align: "center" },
                    { key: "female", header: "Female", align: "center" },
                    { key: "total", header: "Total", align: "center" },
                    { key: "capacity", header: "Capacity", align: "center" },
                    {
                        key: "utilisation",
                        header: "Utilisation",
                        value: (r: any) => Number(r.utilisation.toFixed(1)),
                        render: (r: any) => pct(r.utilisation),
                    },
                ],
                rows,
            };
        },
    },
    {
        slug: "age-distribution",
        title: "Age & Gender Distribution",
        category: "Students",
        icon: "chart",
        description: "Student ages by class and gender for planning and ministry returns.",
        filters: ["class", "level", "gender"],
        build: (ctx, f) => {
            const list = filterStudents(ctx, f, true);
            const ages = [...new Set(list.map(s => ageOf(s.dob)))].filter(Boolean).sort((a, b) => a - b);
            const rows = ages.map(age => {
                const group = list.filter(s => ageOf(s.dob) === age);
                return {
                    id: String(age),
                    age: `${age} years`,
                    male: group.filter(s => s.gender === "Male").length,
                    female: group.filter(s => s.gender === "Female").length,
                    total: group.length,
                };
            });
            const avgAge = list.reduce((a, s) => a + ageOf(s.dob), 0) / Math.max(1, list.length);
            return {
                kpis: [
                    { label: "Students", value: list.length },
                    { label: "Average Age", value: avgAge.toFixed(1), tone: "blue" },
                    { label: "Youngest", value: ages[0] ? `${ages[0]} yrs` : "—", tone: "green" },
                    { label: "Oldest", value: ages.length ? `${ages[ages.length - 1]} yrs` : "—", tone: "violet" },
                ],
                charts: [
                    {
                        title: "Students by Age",
                        kind: "column",
                        items: rows.map(r => ({ label: String(r.id), value: r.total })),
                    },
                ],
                columns: [
                    { key: "age", header: "Age", value: (r: any) => r.age },
                    { key: "male", header: "Male", align: "center" },
                    { key: "female", header: "Female", align: "center" },
                    { key: "total", header: "Total", align: "center" },
                ],
                rows,
            };
        },
    },
    {
        slug: "guardian-contacts",
        title: "Guardian Contact List",
        category: "Students",
        icon: "roles",
        description: "Guardian names and phone numbers per class — for SMS and emergency calls.",
        filters: ["class", "level", "gender"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f, true);
            return {
                kpis: [
                    { label: "Students", value: rows.length },
                    { label: "With Phone", value: rows.filter(s => s.phone).length, tone: "green" },
                    { label: "Missing Phone", value: rows.filter(s => !s.phone).length, tone: "violet" },
                    { label: "Missing Guardian", value: rows.filter(s => !s.guardian).length, tone: "blue" },
                ],
                charts: [],
                columns: [
                    { key: "classId", header: "Class", value: (s: Student) => ctx.className(s.classId) },
                    { key: "id", header: "Admission No" },
                    { key: "name", header: "Student", render: (s: Student) => <b>{s.name}</b> },
                    { key: "guardian", header: "Guardian" },
                    { key: "phone", header: "Phone" },
                    { key: "email", header: "Email" },
                    { key: "address", header: "Address" },
                ],
                rows,
                sort: { key: "classId", dir: "asc" },
            };
        },
    },
    {
        slug: "new-admissions",
        title: "New Admissions",
        category: "Students",
        icon: "plus",
        description: `Students admitted during academic year ${ACADEMIC_YEAR}.`,
        filters: ["class", "level", "gender"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f, true).filter(s => s.admissionDate >= "2026-08-01");
            const activeTotal = ctx.students.filter(s => s.status === "Active").length;
            const byMonth = ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"].map(m => ({
                label: new Date(m + "-01T00:00:00").toLocaleString("en-US", { month: "short" }),
                value: rows.filter(s => s.admissionDate.startsWith(m)).length,
            }));
            return {
                kpis: [
                    { label: "New Admissions", value: rows.length },
                    { label: "Male", value: rows.filter(s => s.gender === "Male").length, tone: "blue" },
                    { label: "Female", value: rows.filter(s => s.gender === "Female").length, tone: "violet" },
                    {
                        label: "Share of School",
                        value: pct((rows.length / Math.max(1, activeTotal)) * 100, 0),
                        tone: "green",
                    },
                ],
                charts: [{ title: "Admissions by Month", kind: "column", items: byMonth }],
                columns: [
                    {
                        key: "admissionDate",
                        header: "Admission Date",
                        render: (s: Student) => formatDate(s.admissionDate),
                    },
                    { key: "id", header: "Admission No" },
                    { key: "name", header: "Student", render: (s: Student) => <b>{s.name}</b> },
                    { key: "classId", header: "Class", value: (s: Student) => ctx.className(s.classId) },
                    { key: "gender", header: "Gender" },
                    { key: "guardian", header: "Guardian" },
                    { key: "phone", header: "Phone" },
                ],
                rows,
                sort: { key: "admissionDate", dir: "desc" },
            };
        },
    },
];
