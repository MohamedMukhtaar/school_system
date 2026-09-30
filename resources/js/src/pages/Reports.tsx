import { ReactNode, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import Icon, { IconName } from "../components/Icon";
import PageHead from "../components/PageHead";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import { BarList, ChartItem, ColumnChart, Donut, KpiRow } from "../components/Charts";
import { exportSheet, printSheet } from "../lib/spreadsheet";
import { computeResults, money, ordinal, pct, subjectStats } from "../lib/analytics";
import { ACADEMIC_YEAR, DAYS, PERIODS, SchoolClass, Student, studentMetrics, useCollection, formatDate, gradeFor } from "../lib/schoolData";

type FilterKey = "class" | "gender" | "exam" | "status" | "subject";
type Kpi = { label: string; value: ReactNode; hint?: string; tone?: string };
type Chart = { title: string; subtitle?: string; kind: "bar" | "column" | "donut"; items: ChartItem[]; suffix?: string; max?: number; center?: ReactNode; caption?: string; decimals?: number };
type Built = { kpis: Kpi[]; charts: Chart[]; columns: Column<any>[]; rows: { id: string }[]; sort?: { key: string; dir: "asc" | "desc" } };
type Ctx = ReturnType<typeof useReportData>;
type ReportDef = { slug: string; title: string; category: string; icon: IconName; description: string; filters: FilterKey[]; build: (ctx: Ctx, f: Record<FilterKey, string>) => Built };

const statusPill = (value: string, bad = false, warn = false) => <span className={`status-pill ${bad ? "overdue" : warn ? "pending" : ""}`}><i/> {value}</span>;
const ageOf = (dob: string) => { if (!dob) return 0; const d = new Date(dob), now = new Date(); return now.getFullYear() - d.getFullYear() - (now < new Date(now.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0); };

function useReportData() {
    const [students] = useCollection("students");
    const [teachers] = useCollection("teachers");
    const [classes] = useCollection("classes");
    const [exams] = useCollection("exams");
    const [results] = useCollection("results");
    const [grades] = useCollection("grades");
    const [timetable] = useCollection("timetable");
    const [attendance] = useCollection("attendance");
    const [feePayments] = useCollection("feePayments");
    const [subjectRows] = useCollection("subjects");
    const subjects = subjectRows.filter(s => s.status !== "Inactive").map(s => String(s.name));
    const className = (id: string) => classes.find(c => c.id === id)?.name || id;
    const teacherName = (id: string) => teachers.find(t => t.id === id)?.name || "Unassigned";
    return { students, teachers, classes, exams, results, grades, timetable, attendance, feePayments, subjects, className, teacherName };
}

const filterStudents = (ctx: Ctx, f: Record<FilterKey, string>, activeOnly = false) => ctx.students.filter(s => (!f.class || s.classId === f.class) && (!f.gender || s.gender === f.gender) && (!f.status ? !activeOnly || s.status === "Active" : s.status === f.status));

export const REPORTS: ReportDef[] = [
    /* ------------------------------- Students ------------------------------- */
    {
        slug: "student-register", title: "Student Register", category: "Students", icon: "users", description: "Complete list of students with class, guardian and contact details.", filters: ["class", "gender", "status"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f);
            return {
                kpis: [{ label: "Students", value: rows.length }, { label: "Male", value: rows.filter(s => s.gender === "Male").length, tone: "blue" }, { label: "Female", value: rows.filter(s => s.gender === "Female").length, tone: "violet" }, { label: "Inactive", value: rows.filter(s => s.status === "Inactive").length, tone: "green" }],
                charts: [],
                columns: [
                    { key: "id", header: "Admission No" }, { key: "name", header: "Student Name", render: (s: Student) => <b>{s.name}</b> }, { key: "classId", header: "Class", value: (s: Student) => ctx.className(s.classId) },
                    { key: "gender", header: "Gender" }, { key: "dob", header: "Date of Birth" }, { key: "guardian", header: "Guardian" }, { key: "phone", header: "Phone" }, { key: "address", header: "Address" },
                    { key: "status", header: "Status", render: (s: Student) => statusPill(s.status, s.status === "Inactive") },
                ],
                rows, sort: { key: "classId", dir: "asc" },
            };
        },
    },
    {
        slug: "enrollment", title: "Enrollment Summary", category: "Students", icon: "school", description: "Class-wise enrollment, gender split and seat utilisation against capacity.", filters: ["status"],
        build: ctx => {
            const rows = ctx.classes.map(c => { const list = ctx.students.filter(s => s.classId === c.id && s.status === "Active"); return { id: c.id, name: c.name, capacity: c.capacity, total: list.length, male: list.filter(s => s.gender === "Male").length, female: list.filter(s => s.gender === "Female").length, utilisation: list.length / Math.max(1, c.capacity) * 100, teacher: ctx.teacherName(c.classTeacher) }; });
            const total = rows.reduce((a, r) => a + r.total, 0), capacity = rows.reduce((a, r) => a + r.capacity, 0);
            return {
                kpis: [{ label: "Enrolled Students", value: total }, { label: "Total Capacity", value: capacity, tone: "blue" }, { label: "Utilisation", value: pct(total / Math.max(1, capacity) * 100), tone: "green" }, { label: "Available Seats", value: capacity - total, tone: "violet" }],
                charts: [
                    { title: "Students per Class", kind: "bar", items: rows.map(r => ({ label: r.name, value: r.total, hint: ` / ${r.capacity}` })) },
                    { title: "Gender Split", kind: "donut", items: [{ label: "Male", value: rows.reduce((a, r) => a + r.male, 0) }, { label: "Female", value: rows.reduce((a, r) => a + r.female, 0) }], center: total, caption: "Students" },
                ],
                columns: [{ key: "id", header: "Code" }, { key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> }, { key: "teacher", header: "Class Teacher" }, { key: "male", header: "Male", align: "center" }, { key: "female", header: "Female", align: "center" }, { key: "total", header: "Total", align: "center" }, { key: "capacity", header: "Capacity", align: "center" }, { key: "utilisation", header: "Utilisation", value: (r: any) => Number(r.utilisation.toFixed(1)), render: (r: any) => pct(r.utilisation) }],
                rows,
            };
        },
    },
    {
        slug: "age-distribution", title: "Age & Gender Distribution", category: "Students", icon: "chart", description: "Student ages by class and gender for planning and ministry returns.", filters: ["class"],
        build: (ctx, f) => {
            const list = filterStudents(ctx, f, true);
            const ages = [...new Set(list.map(s => ageOf(s.dob)))].filter(Boolean).sort((a, b) => a - b);
            const rows = ages.map(age => { const group = list.filter(s => ageOf(s.dob) === age); return { id: String(age), age: `${age} years`, male: group.filter(s => s.gender === "Male").length, female: group.filter(s => s.gender === "Female").length, total: group.length }; });
            const avgAge = list.reduce((a, s) => a + ageOf(s.dob), 0) / Math.max(1, list.length);
            return {
                kpis: [{ label: "Students", value: list.length }, { label: "Average Age", value: avgAge.toFixed(1), tone: "blue" }, { label: "Youngest", value: ages[0] ? `${ages[0]} yrs` : "—", tone: "green" }, { label: "Oldest", value: ages.length ? `${ages[ages.length - 1]} yrs` : "—", tone: "violet" }],
                charts: [{ title: "Students by Age", kind: "column", items: rows.map(r => ({ label: String(r.id), value: r.total })) }],
                columns: [{ key: "age", header: "Age", value: (r: any) => r.age }, { key: "male", header: "Male", align: "center" }, { key: "female", header: "Female", align: "center" }, { key: "total", header: "Total", align: "center" }],
                rows,
            };
        },
    },
    {
        slug: "guardian-contacts", title: "Guardian Contact List", category: "Students", icon: "roles", description: "Guardian names and phone numbers per class — for SMS and emergency calls.", filters: ["class"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f, true);
            return {
                kpis: [{ label: "Students", value: rows.length }, { label: "With Phone", value: rows.filter(s => s.phone).length, tone: "green" }, { label: "Missing Phone", value: rows.filter(s => !s.phone).length, tone: "violet" }, { label: "Missing Guardian", value: rows.filter(s => !s.guardian).length, tone: "blue" }],
                charts: [],
                columns: [{ key: "classId", header: "Class", value: (s: Student) => ctx.className(s.classId) }, { key: "id", header: "Admission No" }, { key: "name", header: "Student", render: (s: Student) => <b>{s.name}</b> }, { key: "guardian", header: "Guardian" }, { key: "phone", header: "Phone" }, { key: "email", header: "Email" }, { key: "address", header: "Address" }],
                rows, sort: { key: "classId", dir: "asc" },
            };
        },
    },
    {
        slug: "new-admissions", title: "New Admissions", category: "Students", icon: "plus", description: `Students admitted during academic year ${ACADEMIC_YEAR}.`, filters: ["class", "gender"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f).filter(s => s.admissionDate >= "2026-08-01");
            const byMonth = ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"].map(m => ({ label: new Date(m + "-01T00:00:00").toLocaleString("en-US", { month: "short" }), value: rows.filter(s => s.admissionDate.startsWith(m)).length }));
            return {
                kpis: [{ label: "New Admissions", value: rows.length }, { label: "Male", value: rows.filter(s => s.gender === "Male").length, tone: "blue" }, { label: "Female", value: rows.filter(s => s.gender === "Female").length, tone: "violet" }, { label: "Share of School", value: pct(rows.length / Math.max(1, ctx.students.length) * 100, 0), tone: "green" }],
                charts: [{ title: "Admissions by Month", kind: "column", items: byMonth }],
                columns: [{ key: "admissionDate", header: "Admission Date", render: (s: Student) => formatDate(s.admissionDate) }, { key: "id", header: "Admission No" }, { key: "name", header: "Student", render: (s: Student) => <b>{s.name}</b> }, { key: "classId", header: "Class", value: (s: Student) => ctx.className(s.classId) }, { key: "gender", header: "Gender" }, { key: "guardian", header: "Guardian" }, { key: "phone", header: "Phone" }],
                rows, sort: { key: "admissionDate", dir: "desc" },
            };
        },
    },

    /* ------------------------------- Academic ------------------------------- */
    {
        slug: "class-performance", title: "Class Performance", category: "Academics & Results", icon: "award", description: "Average score, pass rate and top student for every class in an exam.", filters: ["exam"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const rows = ctx.classes.map(c => { const res = computeResults(exam, ctx.students.filter(s => s.classId === c.id && s.status === "Active"), ctx.results, ctx.grades); const avg = res.reduce((a, r) => a + r.average, 0) / Math.max(1, res.length); return { id: c.id, name: c.name, students: res.length, average: avg, grade: res.length ? gradeFor(avg, ctx.grades).id : "—", passRate: res.filter(r => r.passed).length / Math.max(1, res.length) * 100, top: res[0]?.student.name || "—", topAvg: res[0]?.average || 0, teacher: ctx.teacherName(c.classTeacher) }; }).filter(r => r.students);
            const all = rows.reduce((a, r) => a + r.average * r.students, 0) / Math.max(1, rows.reduce((a, r) => a + r.students, 0));
            const best = [...rows].sort((a, b) => b.average - a.average)[0];
            return {
                kpis: [{ label: "Classes Assessed", value: rows.length, hint: exam?.name }, { label: "School Average", value: pct(all), tone: "blue" }, { label: "Best Class", value: best?.name || "—", hint: best ? pct(best.average) : "", tone: "green" }, { label: "Overall Pass Rate", value: pct(rows.reduce((a, r) => a + r.passRate * r.students, 0) / Math.max(1, rows.reduce((a, r) => a + r.students, 0)), 0), tone: "violet" }],
                charts: [{ title: "Average Score by Class", kind: "bar", items: rows.map(r => ({ label: r.name, value: r.average, tone: r.average < 50 ? "bad" : r.average < 65 ? "warn" : "good" })), max: 100, suffix: "%", decimals: 1 }, { title: "Pass Rate by Class", kind: "bar", items: rows.map(r => ({ label: r.name, value: r.passRate, tone: r.passRate < 60 ? "bad" : "good" })), max: 100, suffix: "%" }],
                columns: [{ key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> }, { key: "teacher", header: "Class Teacher" }, { key: "students", header: "Students", align: "center" }, { key: "average", header: "Average", value: (r: any) => Number(r.average.toFixed(1)), render: (r: any) => pct(r.average) }, { key: "grade", header: "Grade", align: "center" }, { key: "passRate", header: "Pass Rate", value: (r: any) => Number(r.passRate.toFixed(0)), render: (r: any) => pct(r.passRate, 0) }, { key: "top", header: "Top Student" }, { key: "topAvg", header: "Top Average", value: (r: any) => Number(r.topAvg.toFixed(1)), render: (r: any) => pct(r.topAvg) }],
                rows, sort: { key: "average", dir: "desc" },
            };
        },
    },
    {
        slug: "subject-performance", title: "Subject Performance", category: "Academics & Results", icon: "book", description: "Average, highest, lowest and pass rate per subject.", filters: ["exam", "class"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const ids = new Set(ctx.students.filter(s => !f.class || s.classId === f.class).map(s => s.id));
            const rows = subjectStats(exam, ctx.results, ctx.subjects, ids).filter(s => s.entries).map(s => ({ id: s.subject, ...s, teacher: ctx.teachers.filter(t => t.subject === s.subject).map(t => t.name).join(", ") }));
            const best = [...rows].sort((a, b) => b.average - a.average)[0], worst = [...rows].sort((a, b) => a.average - b.average)[0];
            return {
                kpis: [{ label: "Subjects", value: rows.length, hint: exam?.name }, { label: "Strongest Subject", value: best?.subject || "—", hint: best ? pct(best.average) : "", tone: "green" }, { label: "Weakest Subject", value: worst?.subject || "—", hint: worst ? pct(worst.average) : "", tone: "violet" }, { label: "Marks Recorded", value: rows.reduce((a, r) => a + r.entries, 0), tone: "blue" }],
                charts: [{ title: "Average by Subject", kind: "bar", items: rows.map(r => ({ label: r.subject, value: r.average, tone: r.average < 50 ? "bad" : r.average < 65 ? "warn" : "good" })), max: 100, suffix: "%", decimals: 1 }, { title: "Pass Rate by Subject", kind: "bar", items: rows.map(r => ({ label: r.subject, value: r.passRate })), max: 100, suffix: "%" }],
                columns: [{ key: "subject", header: "Subject", render: (r: any) => <b>{r.subject}</b> }, { key: "teacher", header: "Teachers" }, { key: "entries", header: "Entries", align: "center" }, { key: "average", header: "Average", value: (r: any) => Number(r.average.toFixed(1)), render: (r: any) => pct(r.average) }, { key: "highest", header: "Highest", align: "center" }, { key: "lowest", header: "Lowest", align: "center" }, { key: "passRate", header: "Pass Rate", value: (r: any) => Number(r.passRate.toFixed(0)), render: (r: any) => pct(r.passRate, 0) }],
                rows, sort: { key: "average", dir: "desc" },
            };
        },
    },
    {
        slug: "merit-list", title: "Merit List", category: "Academics & Results", icon: "award", description: "School-wide ranking of the highest-performing students.", filters: ["exam", "class", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const rows = computeResults(exam, filterStudents(ctx, f, true), ctx.results, ctx.grades).map(r => ({ ...r, className: ctx.className(r.student.classId) }));
            return {
                kpis: [{ label: "Ranked Students", value: rows.length, hint: exam?.name }, { label: "First Place", value: rows[0]?.student.name || "—", hint: rows[0] ? pct(rows[0].average) : "", tone: "green" }, { label: "A / A+ Grades", value: rows.filter(r => r.grade.id.startsWith("A")).length, tone: "blue" }, { label: "Average of Top 10", value: pct(rows.slice(0, 10).reduce((a, r) => a + r.average, 0) / Math.max(1, Math.min(10, rows.length))), tone: "violet" }],
                charts: [{ title: "Top 10 Students", kind: "bar", items: rows.slice(0, 10).map(r => ({ label: r.student.name, value: r.average })), max: 100, suffix: "%", decimals: 1 }],
                columns: [{ key: "position", header: "Rank", value: (r: any) => r.position, render: (r: any) => <span className={`position-badge p${Math.min(r.position, 4)}`}>{ordinal(r.position)}</span> }, { key: "id", header: "Admission No" }, { key: "name", header: "Student", value: (r: any) => r.student.name, render: (r: any) => <b>{r.student.name}</b> }, { key: "className", header: "Class" }, { key: "gender", header: "Gender", value: (r: any) => r.student.gender }, { key: "total", header: "Total", align: "center" }, { key: "average", header: "Average", value: (r: any) => Number(r.average.toFixed(1)), render: (r: any) => pct(r.average) }, { key: "grade", header: "Grade", value: (r: any) => r.grade.id }],
                rows, sort: { key: "position", dir: "asc" },
            };
        },
    },
    {
        slug: "at-risk", title: "Students At Risk", category: "Academics & Results", icon: "alert", description: "Students below the pass mark or failing several subjects, for intervention.", filters: ["exam", "class"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const rows = computeResults(exam, filterStudents(ctx, f, true), ctx.results, ctx.grades).filter(r => !r.passed || r.failedSubjects >= 2 || r.average < 55).map(r => {
                const weak = ctx.subjects.filter(s => (r.marks[s] ?? 100) < (exam?.passMarks || 50));
                const attendance = studentMetrics(r.student).rate;
                return { ...r, className: ctx.className(r.student.classId), weak: weak.join(", ") || "—", attendance, risk: !r.passed && attendance < 85 ? "High" : !r.passed || r.failedSubjects >= 3 ? "Medium" : "Watch" };
            });
            return {
                kpis: [{ label: "Students At Risk", value: rows.length, hint: exam?.name }, { label: "High Risk", value: rows.filter(r => r.risk === "High").length, hint: "Failing and low attendance", tone: "violet" }, { label: "Failed Overall", value: rows.filter(r => !r.passed).length, tone: "blue" }, { label: "Also Chronically Absent", value: rows.filter(r => r.attendance < 85).length, tone: "green" }],
                charts: [{ title: "At-Risk Students by Class", kind: "bar", items: ctx.classes.map(c => ({ label: c.name, value: rows.filter(r => r.student.classId === c.id).length, tone: "bad" as const })).filter(i => i.value) }],
                columns: [{ key: "id", header: "Admission No" }, { key: "name", header: "Student", value: (r: any) => r.student.name, render: (r: any) => <b>{r.student.name}</b> }, { key: "className", header: "Class" }, { key: "average", header: "Average", value: (r: any) => Number(r.average.toFixed(1)), render: (r: any) => pct(r.average) }, { key: "failedSubjects", header: "Failed Subjects", align: "center" }, { key: "weak", header: "Weak Subjects" }, { key: "attendance", header: "Attendance", value: (r: any) => Number(r.attendance.toFixed(1)), render: (r: any) => pct(r.attendance) }, { key: "risk", header: "Risk", render: (r: any) => statusPill(r.risk, r.risk === "High", r.risk !== "High") }, { key: "guardian", header: "Guardian Phone", value: (r: any) => r.student.phone }],
                rows, sort: { key: "average", dir: "asc" },
            };
        },
    },
    {
        slug: "grade-distribution", title: "Grade Distribution", category: "Academics & Results", icon: "chart", description: "Number of students in each grade band, per class.", filters: ["exam"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const all = computeResults(exam, ctx.students.filter(s => s.status === "Active"), ctx.results, ctx.grades);
            const rows = ctx.classes.map(c => { const res = all.filter(r => r.student.classId === c.id); return { id: c.id, name: c.name, total: res.length, ...Object.fromEntries(ctx.grades.map(g => [g.id, res.filter(r => r.grade.id === g.id).length])) }; }).filter(r => r.total);
            return {
                kpis: [{ label: "Students Graded", value: all.length, hint: exam?.name }, ...ctx.grades.slice(0, 1).map(g => ({ label: `${g.id} Grades`, value: all.filter(r => r.grade.id === g.id).length, tone: "green" })), { label: "Passing Grades", value: all.filter(r => r.grade.id !== "F").length, tone: "blue" }, { label: "F Grades", value: all.filter(r => r.grade.id === "F").length, tone: "violet" }],
                charts: [{ title: "School-wide Grade Distribution", kind: "column", items: ctx.grades.map(g => ({ label: g.id, value: all.filter(r => r.grade.id === g.id).length, tone: g.id === "F" ? "bad" as const : undefined })) }],
                columns: [{ key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> }, ...ctx.grades.map(g => ({ key: g.id, header: g.id, align: "center" as const })), { key: "total", header: "Total", align: "center" }],
                rows,
            };
        },
    },
    {
        slug: "exam-progress", title: "Exam Progress", category: "Academics & Results", icon: "refresh", description: "Change in each student's average between two exams.", filters: ["class"],
        build: (ctx, f) => {
            const [first, second] = ctx.exams.filter(e => ctx.results.some(r => r.examId === e.id));
            const list = filterStudents(ctx, f, true);
            const a = computeResults(first, list, ctx.results, ctx.grades), b = computeResults(second, list, ctx.results, ctx.grades);
            const rows = a.map(x => { const y = b.find(r => r.id === x.id); return y ? { id: x.id, name: x.student.name, className: ctx.className(x.student.classId), before: x.average, after: y.average, change: y.average - x.average } : null; }).filter(Boolean) as { id: string; name: string; className: string; before: number; after: number; change: number }[];
            return {
                kpis: [{ label: "Compared", value: rows.length, hint: first && second ? `${first.name} → ${second.name}` : "Needs two exams with results" }, { label: "Improved", value: rows.filter(r => r.change > 0.5).length, tone: "green" }, { label: "Declined", value: rows.filter(r => r.change < -0.5).length, tone: "violet" }, { label: "Average Change", value: `${(rows.reduce((s, r) => s + r.change, 0) / Math.max(1, rows.length)).toFixed(1)} pts`, tone: "blue" }],
                charts: [{ title: "Most Improved", kind: "bar", items: [...rows].sort((x, y) => y.change - x.change).slice(0, 8).filter(r => r.change > 0).map(r => ({ label: r.name, value: r.change, tone: "good" as const })), suffix: " pts", decimals: 1 }],
                columns: [{ key: "id", header: "Admission No" }, { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> }, { key: "className", header: "Class" }, { key: "before", header: first?.name || "Exam 1", value: (r: any) => Number(r.before.toFixed(1)), render: (r: any) => pct(r.before) }, { key: "after", header: second?.name || "Exam 2", value: (r: any) => Number(r.after.toFixed(1)), render: (r: any) => pct(r.after) }, { key: "change", header: "Change", value: (r: any) => Number(r.change.toFixed(1)), render: (r: any) => <span className={r.change >= 0 ? "trend-up" : "trend-down"}>{r.change >= 0 ? "▲" : "▼"} {Math.abs(r.change).toFixed(1)}</span> }],
                rows, sort: { key: "change", dir: "desc" },
            };
        },
    },

    /* ------------------------------ Attendance ------------------------------ */
    {
        slug: "attendance-summary", title: "Attendance Summary", category: "Attendance", icon: "calendar", description: "Attendance rate, absences and late arrivals per class for the term.", filters: ["gender"],
        build: (ctx, f) => {
            const rows = ctx.classes.map(c => { const list = ctx.students.filter(s => s.classId === c.id && s.status === "Active" && (!f.gender || s.gender === f.gender)).map(studentMetrics); const days = list.reduce((a, m) => a + m.schoolDays, 0); return { id: c.id, name: c.name, students: list.length, present: list.reduce((a, m) => a + m.present, 0), absent: list.reduce((a, m) => a + m.absent, 0), late: list.reduce((a, m) => a + m.late, 0), rate: list.reduce((a, m) => a + m.present, 0) / Math.max(1, days) * 100, chronic: list.filter(m => m.rate < 85).length }; }).filter(r => r.students);
            const present = rows.reduce((a, r) => a + r.present, 0), absent = rows.reduce((a, r) => a + r.absent, 0);
            return {
                kpis: [{ label: "Attendance Rate", value: pct(present / Math.max(1, present + absent) * 100), hint: "Term to date" }, { label: "Student-days Present", value: present.toLocaleString(), tone: "green" }, { label: "Student-days Absent", value: absent.toLocaleString(), tone: "violet" }, { label: "Chronic Absentees", value: rows.reduce((a, r) => a + r.chronic, 0), hint: "Below 85%", tone: "blue" }],
                charts: [{ title: "Attendance Rate by Class", kind: "bar", items: rows.map(r => ({ label: r.name, value: r.rate, tone: r.rate < 88 ? "warn" : "good" })), max: 100, suffix: "%", decimals: 1 }, { title: "Present vs Absent", kind: "donut", items: [{ label: "Present", value: present }, { label: "Absent", value: absent }], center: pct(present / Math.max(1, present + absent) * 100, 0), caption: "Present" }],
                columns: [{ key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> }, { key: "students", header: "Students", align: "center" }, { key: "present", header: "Present Days", align: "center" }, { key: "absent", header: "Absent Days", align: "center" }, { key: "late", header: "Late", align: "center" }, { key: "rate", header: "Rate", value: (r: any) => Number(r.rate.toFixed(1)), render: (r: any) => pct(r.rate) }, { key: "chronic", header: "Chronic Absentees", align: "center" }],
                rows,
            };
        },
    },
    {
        slug: "chronic-absence", title: "Chronic Absence", category: "Attendance", icon: "alert", description: "Students below 85% attendance with guardian contacts for follow-up.", filters: ["class", "gender"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f, true).map(s => ({ ...s, m: studentMetrics(s) })).filter(s => s.m.rate < 85);
            return {
                kpis: [{ label: "Chronically Absent", value: rows.length }, { label: "Below 75%", value: rows.filter(r => r.m.rate < 75).length, tone: "violet" }, { label: "Days Missed", value: rows.reduce((a, r) => a + r.m.absent, 0), tone: "blue" }, { label: "Share of Students", value: pct(rows.length / Math.max(1, filterStudents(ctx, f, true).length) * 100, 0), tone: "green" }],
                charts: [{ title: "By Class", kind: "bar", items: ctx.classes.map(c => ({ label: c.name, value: rows.filter(r => r.classId === c.id).length, tone: "bad" as const })).filter(i => i.value) }],
                columns: [{ key: "id", header: "Admission No" }, { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> }, { key: "classId", header: "Class", value: (r: any) => ctx.className(r.classId) }, { key: "present", header: "Present", value: (r: any) => r.m.present }, { key: "absent", header: "Absent", value: (r: any) => r.m.absent }, { key: "rate", header: "Rate", value: (r: any) => Number(r.m.rate.toFixed(1)), render: (r: any) => statusPill(pct(r.m.rate), r.m.rate < 75, r.m.rate >= 75) }, { key: "guardian", header: "Guardian" }, { key: "phone", header: "Phone" }],
                rows, sort: { key: "rate", dir: "asc" },
            };
        },
    },

    /* --------------------------------- Staff -------------------------------- */
    {
        slug: "teacher-register", title: "Teacher Register", category: "Teachers & Staff", icon: "roles", description: "All teachers with subject, department, qualification and contacts.", filters: ["subject", "status"],
        build: (ctx, f) => {
            const rows = ctx.teachers.filter(t => (!f.subject || t.subject === f.subject) && (!f.status || t.status === f.status));
            return {
                kpis: [{ label: "Teachers", value: rows.length }, { label: "Male", value: rows.filter(t => t.gender === "Male").length, tone: "blue" }, { label: "Female", value: rows.filter(t => t.gender === "Female").length, tone: "violet" }, { label: "Departments", value: new Set(rows.map(t => t.department)).size, tone: "green" }],
                charts: [{ title: "Teachers by Department", kind: "donut", items: [...new Set(rows.map(t => t.department))].map(d => ({ label: d, value: rows.filter(t => t.department === d).length })), center: rows.length, caption: "Teachers" }],
                columns: [{ key: "id", header: "Employee ID" }, { key: "name", header: "Name", render: (t: any) => <b>{t.name}</b> }, { key: "gender", header: "Gender" }, { key: "subject", header: "Subject" }, { key: "department", header: "Department" }, { key: "qualification", header: "Qualification" }, { key: "phone", header: "Phone" }, { key: "email", header: "Email" }, { key: "joinDate", header: "Joined" }, { key: "status", header: "Status", render: (t: any) => statusPill(t.status, t.status === "Inactive") }],
                rows,
            };
        },
    },
    {
        slug: "teacher-workload", title: "Teacher Workload", category: "Teachers & Staff", icon: "clock", description: "Weekly periods per teacher from the timetable, against their maximum load.", filters: ["subject"],
        build: (ctx, f) => {
            const rows = ctx.teachers.filter(t => t.status === "Active" && (!f.subject || t.subject === f.subject)).map(t => { const mine = ctx.timetable.filter(s => s.teacherId === t.id); return { ...t, periods: mine.length, classes: new Set(mine.map(s => s.classId)).size, load: mine.length / t.maxPeriods * 100, perDay: DAYS.map(d => mine.filter(s => s.day === d).length).join(" / ") }; });
            return {
                kpis: [{ label: "Teachers", value: rows.length }, { label: "Total Periods", value: rows.reduce((a, r) => a + r.periods, 0), tone: "blue" }, { label: "Overloaded", value: rows.filter(r => r.periods > r.maxPeriods).length, tone: "violet" }, { label: "Average Load", value: pct(rows.reduce((a, r) => a + r.load, 0) / Math.max(1, rows.length), 0), tone: "green" }],
                charts: [{ title: "Periods per Week", kind: "bar", items: rows.map(r => ({ label: r.name, value: r.periods, hint: ` / ${r.maxPeriods}`, tone: r.periods > r.maxPeriods ? "bad" : "good" })) }],
                columns: [{ key: "id", header: "Employee ID" }, { key: "name", header: "Teacher", render: (r: any) => <b>{r.name}</b> }, { key: "subject", header: "Subject" }, { key: "periods", header: "Periods / Week", align: "center" }, { key: "maxPeriods", header: "Max", align: "center" }, { key: "load", header: "Load", value: (r: any) => Number(r.load.toFixed(0)), render: (r: any) => statusPill(pct(r.load, 0), r.load > 100, r.load < 50) }, { key: "classes", header: "Classes", align: "center" }, { key: "perDay", header: `Per Day (${DAYS.map(d => d.slice(0, 3)).join("/")})` }],
                rows, sort: { key: "periods", dir: "desc" },
            };
        },
    },
    {
        slug: "class-allocation", title: "Class Allocation", category: "Teachers & Staff", icon: "school", description: "Class teachers, rooms and the subject teachers assigned to each class.", filters: [],
        build: ctx => {
            const rows = ctx.classes.map((c: SchoolClass) => { const slots = ctx.timetable.filter(s => s.classId === c.id); return { id: c.id, name: c.name, room: c.room, classTeacher: ctx.teacherName(c.classTeacher), subjects: new Set(slots.map(s => s.subject)).size, teachers: [...new Set(slots.map(s => ctx.teacherName(s.teacherId)))].join(", "), periods: slots.length, free: DAYS.length * PERIODS.filter(p => !p.isBreak).length - slots.length }; });
            return {
                kpis: [{ label: "Classes", value: rows.length }, { label: "Without Class Teacher", value: ctx.classes.filter(c => !c.classTeacher).length, tone: "violet" }, { label: "Periods Scheduled", value: rows.reduce((a, r) => a + r.periods, 0), tone: "blue" }, { label: "Free Periods", value: rows.reduce((a, r) => a + r.free, 0), tone: "green" }],
                charts: [],
                columns: [{ key: "id", header: "Code" }, { key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> }, { key: "room", header: "Room" }, { key: "classTeacher", header: "Class Teacher" }, { key: "subjects", header: "Subjects", align: "center" }, { key: "periods", header: "Periods", align: "center" }, { key: "free", header: "Free", align: "center" }, { key: "teachers", header: "Subject Teachers" }],
                rows,
            };
        },
    },

    /* -------------------------------- Finance ------------------------------- */
    {
        slug: "fee-collection", title: "Fee Collection", category: "Finance", icon: "money", description: "Expected, collected and outstanding fees per class for the term.", filters: [],
        build: ctx => {
            const rows = ctx.classes.map(c => { const list = ctx.students.filter(s => s.classId === c.id && s.status === "Active").map(studentMetrics); const expected = list.reduce((a, m) => a + m.expected, 0), paid = list.reduce((a, m) => a + m.paid, 0); return { id: c.id, name: c.name, students: list.length, fee: list[0]?.monthlyFee || 0, expected, paid, balance: expected - paid, rate: paid / Math.max(1, expected) * 100, cleared: list.filter(m => !m.balance).length }; }).filter(r => r.students);
            const expected = rows.reduce((a, r) => a + r.expected, 0), paid = rows.reduce((a, r) => a + r.paid, 0);
            return {
                kpis: [{ label: "Expected Fees", value: money(expected), hint: "4 months, active students" }, { label: "Collected", value: money(paid), tone: "green" }, { label: "Outstanding", value: money(expected - paid), tone: "violet" }, { label: "Collection Rate", value: pct(paid / Math.max(1, expected) * 100), tone: "blue" }],
                charts: [{ title: "Collection Rate by Class", kind: "bar", items: rows.map(r => ({ label: r.name, value: r.rate, tone: r.rate < 75 ? "bad" : r.rate < 90 ? "warn" : "good" })), max: 100, suffix: "%" }, { title: "Collected vs Outstanding", kind: "donut", items: [{ label: "Collected", value: paid }, { label: "Outstanding", value: expected - paid }], center: pct(paid / Math.max(1, expected) * 100, 0), caption: "Collected" }],
                columns: [{ key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> }, { key: "students", header: "Students", align: "center" }, { key: "fee", header: "Monthly Fee", render: (r: any) => money(r.fee) }, { key: "expected", header: "Expected", render: (r: any) => money(r.expected) }, { key: "paid", header: "Collected", render: (r: any) => money(r.paid) }, { key: "balance", header: "Outstanding", render: (r: any) => money(r.balance) }, { key: "rate", header: "Rate", value: (r: any) => Number(r.rate.toFixed(1)), render: (r: any) => pct(r.rate) }, { key: "cleared", header: "Fully Paid", align: "center" }],
                rows,
            };
        },
    },
    {
        slug: "fee-defaulters", title: "Fee Defaulters", category: "Finance", icon: "alert", description: "Students with outstanding balances, sorted by amount owed.", filters: ["class"],
        build: (ctx, f) => {
            const rows = filterStudents(ctx, f, true).map(s => ({ ...s, m: studentMetrics(s) })).filter(s => s.m.balance > 0);
            return {
                kpis: [{ label: "Students with Balance", value: rows.length }, { label: "Total Outstanding", value: money(rows.reduce((a, r) => a + r.m.balance, 0)), tone: "violet" }, { label: "Owing 3+ Months", value: rows.filter(r => r.m.balance >= r.m.monthlyFee * 3).length, tone: "blue" }, { label: "Average Balance", value: money(rows.reduce((a, r) => a + r.m.balance, 0) / Math.max(1, rows.length)), tone: "green" }],
                charts: [{ title: "Outstanding by Class", kind: "bar", items: ctx.classes.map(c => ({ label: c.name, value: rows.filter(r => r.classId === c.id).reduce((a, r) => a + r.m.balance, 0), tone: "bad" as const })).filter(i => i.value), suffix: "" }],
                columns: [{ key: "id", header: "Admission No" }, { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> }, { key: "classId", header: "Class", value: (r: any) => ctx.className(r.classId) }, { key: "expected", header: "Expected", value: (r: any) => r.m.expected, render: (r: any) => money(r.m.expected) }, { key: "paid", header: "Paid", value: (r: any) => r.m.paid, render: (r: any) => money(r.m.paid) }, { key: "balance", header: "Balance", value: (r: any) => r.m.balance, render: (r: any) => <b className="mark-fail">{money(r.m.balance)}</b> }, { key: "months", header: "Months Owed", value: (r: any) => Math.round(r.m.balance / r.m.monthlyFee) }, { key: "guardian", header: "Guardian" }, { key: "phone", header: "Phone" }],
                rows, sort: { key: "balance", dir: "desc" },
            };
        },
    },
];

/** Legacy sidebar paths map onto the new report slugs. */
const LEGACY: Record<string, string> = { students: "student-register", attendance: "attendance-summary", exams: "class-performance", finance: "fee-collection", staff: "teacher-register" };
const CATEGORY_ICONS: Record<string, IconName> = { Students: "users", "Academics & Results": "award", Attendance: "calendar", "Teachers & Staff": "roles", Finance: "money" };

export default function Reports() {
    const { slug } = useParams();
    const { pathname } = useLocation();
    const key = slug || pathname.split("/")[2] || "";
    const report = REPORTS.find(r => r.slug === (LEGACY[key] || key));
    return report ? <ReportView key={report.slug} report={report}/> : <ReportHub/>;
}

function ReportHub() {
    const [query, setQuery] = useState("");
    const ctx = useReportData();
    const categories = [...new Set(REPORTS.map(r => r.category))];
    const visible = REPORTS.filter(r => `${r.title} ${r.description} ${r.category}`.toLowerCase().includes(query.toLowerCase()));
    return <div className="operations-page">
        <PageHead title="Reports" breadcrumb="Reports" description={`${REPORTS.length} reports across students, results, attendance, staff and finance. Every report exports to Excel, CSV and PDF.`}/>
        <KpiRow items={[
            { label: "Students", value: ctx.students.filter(s => s.status === "Active").length, hint: "Active enrollments" },
            { label: "Teachers", value: ctx.teachers.filter(t => t.status === "Active").length, hint: "Active teaching staff", tone: "blue" },
            { label: "Classes", value: ctx.classes.length, hint: `Academic year ${ACADEMIC_YEAR}`, tone: "green" },
            { label: "Exam Marks", value: ctx.results.length.toLocaleString(), hint: `${ctx.exams.length} exams`, tone: "violet" },
        ]}/>
        <div className="report-hub-search table-search"><Icon name="search" size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search reports"/></div>
        {categories.map(category => { const items = visible.filter(r => r.category === category); return items.length ? <section key={category} className="report-hub-group">
            <h2><span><Icon name={CATEGORY_ICONS[category] || "logs"} size={16}/></span>{category}<small>{items.length}</small></h2>
            <div className="report-hub-grid">{items.map(r => <Link key={r.slug} to={`/reports/${r.slug}`} className="report-hub-card panel"><span className="report-hub-icon"><Icon name={r.icon} size={18}/></span><div><b>{r.title}</b><p>{r.description}</p></div><Icon name="chevron" size={16}/></Link>)}</div>
        </section> : null; })}
        {!visible.length && <section className="panel report-placeholder"><div><Icon name="search" size={28}/><h2>No reports match "{query}"</h2></div></section>}
    </div>;
}

function ReportView({ report }: { report: ReportDef }) {
    const navigate = useNavigate();
    const ctx = useReportData();
    const empty = { class: "", gender: "", exam: "", status: "", subject: "" };
    const [filters, setFilters] = useState<Record<FilterKey, string>>(empty);
    const built = useMemo(() => report.build(ctx, filters), [report, ctx.students, ctx.teachers, ctx.classes, ctx.exams, ctx.results, ctx.grades, ctx.timetable, ctx.attendance, ctx.feePayments, filters]); // eslint-disable-line react-hooks/exhaustive-deps
    const filterText = (Object.entries(filters) as [FilterKey, string][]).filter(([, v]) => v).map(([k, v]) => k === "class" ? ctx.className(v) : k === "exam" ? ctx.exams.find(e => e.id === v)?.name : v).join(" · ");
    const sheet = () => sheetFromColumns(built.columns, built.rows);
    const plainKpis = built.kpis.map(k => ({ label: k.label, value: typeof k.value === "string" || typeof k.value === "number" ? k.value : "" }));
    const exportPdf = () => printSheet(report.title, sheet(), `${filterText || "All records"} · ${built.rows.length} rows`, plainKpis);
    const options: Record<FilterKey, { label: string; items: { value: string; label: string }[] }> = {
        class: { label: "Class", items: ctx.classes.map(c => ({ value: c.id, label: c.name })) },
        gender: { label: "Gender", items: ["Male", "Female"].map(g => ({ value: g, label: g })) },
        exam: { label: "Exam", items: ctx.exams.map(e => ({ value: e.id, label: e.name })) },
        status: { label: "Status", items: ["Active", "Inactive"].map(s => ({ value: s, label: s })) },
        subject: { label: "Subject", items: ctx.subjects.map(s => ({ value: s, label: s })) },
    };

    return <div className="operations-page report-view">
        <PageHead title={report.title} breadcrumb="Reports" description={report.description} onPdf={exportPdf} onExcel={() => exportSheet("xlsx", report.title, sheet())}>
            <button className="btn btn-light" onClick={() => navigate("/reports")}><Icon name="arrowLeft" size={15}/> All Reports</button>
        </PageHead>
        <div className="report-switcher no-print">{REPORTS.filter(r => r.category === report.category).map(r => <Link key={r.slug} to={`/reports/${r.slug}`} className={r.slug === report.slug ? "active" : ""}>{r.title}</Link>)}</div>
        {report.filters.length > 0 && <section className="panel filter-card no-print">
            {report.filters.map(key => <label key={key}>{options[key].label}<select value={filters[key]} onChange={e => setFilters({ ...filters, [key]: e.target.value })}><option value="">{key === "exam" ? ctx.exams[0]?.name : `All ${options[key].label === "Class" ? "Classes" : options[key].label + "s"}`}</option>{options[key].items.filter(i => key !== "exam" || i.value !== ctx.exams[0]?.id).map(i => <option key={i.value} value={i.value}>{i.label}</option>)}</select></label>)}
            <button className="btn btn-light" onClick={() => setFilters(empty)}><Icon name="refresh" size={14}/> Reset</button>
            <div className="filter-meta"><span>Generated <b>{new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}</b></span></div>
        </section>}
        <KpiRow items={built.kpis}/>
        {built.charts.length > 0 && <div className={`report-charts ${built.charts.length === 1 ? "single" : ""}`}>{built.charts.map(chart => <section key={chart.title} className="panel">
            <div className="panel-heading"><div><h2>{chart.title}</h2>{chart.subtitle && <p>{chart.subtitle}</p>}</div></div>
            {chart.kind === "bar" ? <BarList items={chart.items} max={chart.max} suffix={chart.suffix} decimals={chart.decimals}/> : chart.kind === "column" ? <ColumnChart items={chart.items} suffix={chart.suffix}/> : <Donut items={chart.items} center={chart.center} caption={chart.caption}/>}
        </section>)}</div>}
        <DataTable rows={built.rows} columns={built.columns} title={report.title} selectable initialSort={built.sort} pageSize={25}/>
    </div>;
}
