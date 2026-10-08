import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import Icon, { IconName } from "../components/Icon";
import PageHead from "../components/PageHead";
import FilterBar, { FilterDef } from "../components/FilterBar";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import { BarList, ChartItem, ColumnChart, Donut, KpiRow } from "../components/Charts";
import { ExportFormat, exportSheet, fileStamp, exportPdf, printSheet } from "../lib/spreadsheet";
import { StudentResult, computeResults, money, ordinal, pct, subjectStats } from "../lib/analytics";
import { billingStart, studentStatement, statementTotals } from "../lib/studentAccount";
import { buildLedger, totalsByAccount, inRange, isCashAccount, signedBalance, AccountType, LedgerLine, AR, AP, SALARIES_PAYABLE, RETAINED } from "../lib/ledger";
import { ACADEMIC_YEAR, DAYS, PERIODS, SchoolClass, Student, studentMetrics, useCollection, formatDate, gradeFor } from "../lib/schoolData";
import { useOptionalOrganization } from "../contexts/OrganizationContext";

type FilterKey = "class" | "level" | "gender" | "exam" | "status" | "subject" | "department" | "from" | "to" | "employee" | "account" | "charge" | "student" | "scope" | "rank" | "limit";
type Kpi = { label: string; value: ReactNode; hint?: string; tone?: string };
type Chart = { title: string; subtitle?: string; kind: "bar" | "column" | "donut"; items: ChartItem[]; suffix?: string; max?: number; center?: ReactNode; caption?: string; decimals?: number };
type Built = { kpis: Kpi[]; charts: Chart[]; columns: Column<any>[]; rows: { id: string }[]; sort?: { key: string; dir: "asc" | "desc" } };
type Ctx = ReturnType<typeof useReportData>;
type ReportDef = { slug: string; title: string; category: string; icon: IconName; description: string; filters: FilterKey[]; build: (ctx: Ctx, f: Record<FilterKey, string>) => Built };

const sum = <T,>(rows: T[], key: keyof T) => rows.reduce((a, r) => a + (Number(r[key]) || 0), 0);
const money2 = (value: number) => `${value < 0 ? "−" : ""}$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const moneyCols = (...cols: [string, string][]): Column<any>[] => cols.map(([key, header]) => ({ key, header, align: "right" as const, value: (r: any) => Number(r[key]) || 0, render: (r: any) => money2(Number(r[key]) || 0) }));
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
    const [staff] = useCollection("staff");
    const [feeStructure] = useCollection("feeStructure");
    const [studentCharges] = useCollection("studentCharges");
    const [payroll] = useCollection("payroll");
    const [expenses] = useCollection("expenses");
    const [expenseCharges] = useCollection("expenseCharges");
    const [expensePayments] = useCollection("expensePayments");
    const className = (id: string) => classes.find(c => c.id === id)?.name || id;
    const teacherName = (id: string) => teachers.find(t => t.id === id)?.name || "Unassigned";
    const employees = useMemo(() => [
        ...teachers.map(t => ({ id: t.id, name: t.name, kind: "Teacher", role: `Teacher – ${t.subject}`, department: t.department, phone: t.phone, email: t.email, joinDate: t.joinDate, status: t.status })),
        ...staff.map(s => ({ id: String(s.id), name: String(s.name), kind: "Staff", role: String(s.designation || "Staff"), department: String(s.department || ""), phone: String(s.phone || ""), email: String(s.email || ""), joinDate: String(s.joinDate || ""), status: String(s.status || "Active") })),
    ], [teachers, staff]);
    const employeeName = (id: string) => employees.find(e => e.id === id)?.name || id;
    // payroll entries dated at the end of their month, filtered by the report's date range
    const payrollLines = useMemo(() => payroll.map(p => { const e = employees.find(x => x.id === p.employeeId); const [y, m] = String(p.period).split("-").map(Number); const basic = Number(p.basic) || 0, allowances = Number(p.allowances) || 0, deductions = Number(p.deductions) || 0;
        return { id: String(p.id), employeeId: String(p.employeeId), name: e?.name || String(p.employeeId), role: e?.role || "", department: e?.department || "—", period: String(p.period), date: y && m ? new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) : String(p.period), basic, allowances, deductions, net: basic + allowances - deductions, method: String(p.method || ""), status: String(p.status || "") }; }), [payroll, employees]);
    const payrollIn = (f: Record<FilterKey, string>) => payrollLines.filter(l => inRange(l.date, f.from, f.to));
    const ledger = useMemo(() => buildLedger({ students, classes, feeStructure, studentCharges, feePayments, expenses, expenseCharges, expensePayments, payroll, employeeName }), [students, classes, feeStructure, studentCharges, feePayments, expenses, expenseCharges, expensePayments, payroll, employees]); // eslint-disable-line react-hooks/exhaustive-deps
    const accountNames = useMemo(() => totalsByAccount(ledger).map(t => t.account), [ledger]);
    const statement = (s: Student) => studentStatement(s, { classes, feeStructure, studentCharges, feePayments });
    const defaultAccount = accountNames.find(a => a !== AR) || accountNames[0] || "";
    return { students, teachers, classes, exams, results, grades, timetable, attendance, feePayments, subjects, className, teacherName, employees, payrollIn, ledger, accountNames, defaultAccount, statement, expenses, expenseCharges, expensePayments };
}

const levelOf = (ctx: Ctx, classId: string) => ctx.classes.find(c => c.id === classId)?.level;
const filterClasses = (ctx: Ctx, f: Record<FilterKey, string>) => ctx.classes.filter(c => (!f.class || c.id === f.class) && (!f.level || c.level === f.level));
const filterStudents = (ctx: Ctx, f: Record<FilterKey, string>, activeOnly = false) => ctx.students.filter(s => (!f.class || s.classId === f.class) && (!f.level || levelOf(ctx, s.classId) === f.level) && (!f.gender || s.gender === f.gender) && (!f.status ? !activeOnly || s.status === "Active" : s.status === f.status));

export const REPORTS: ReportDef[] = [
    /* ------------------------------- Students ------------------------------- */
    {
        slug: "student-register", title: "Student Register", category: "Students", icon: "users", description: "Complete list of students with class, guardian and contact details.", filters: ["class", "level", "gender", "status"],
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
        slug: "enrollment", title: "Enrollment Summary", category: "Students", icon: "school", description: "Class-wise enrollment, gender split and seat utilisation against capacity.", filters: ["level"],
        build: (ctx, f) => {
            const rows = filterClasses(ctx, f).map(c => { const list = ctx.students.filter(s => s.classId === c.id && s.status === "Active"); return { id: c.id, name: c.name, capacity: c.capacity, total: list.length, male: list.filter(s => s.gender === "Male").length, female: list.filter(s => s.gender === "Female").length, utilisation: list.length / Math.max(1, c.capacity) * 100, teacher: ctx.teacherName(c.classTeacher) }; });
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
        slug: "age-distribution", title: "Age & Gender Distribution", category: "Students", icon: "chart", description: "Student ages by class and gender for planning and ministry returns.", filters: ["class", "level", "gender"],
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
        slug: "guardian-contacts", title: "Guardian Contact List", category: "Students", icon: "roles", description: "Guardian names and phone numbers per class — for SMS and emergency calls.", filters: ["class", "level", "gender"],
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
        slug: "new-admissions", title: "New Admissions", category: "Students", icon: "plus", description: `Students admitted during academic year ${ACADEMIC_YEAR}.`, filters: ["class", "level", "gender"],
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
        slug: "class-performance", title: "Class Performance", category: "Exams & Results", icon: "award", description: "Average score, pass rate and top student for every class in an exam.", filters: ["exam", "level"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const rows = filterClasses(ctx, f).map(c => { const res = computeResults(exam, ctx.students.filter(s => s.classId === c.id && s.status === "Active"), ctx.results, ctx.grades); const avg = res.reduce((a, r) => a + r.average, 0) / Math.max(1, res.length); return { id: c.id, name: c.name, students: res.length, average: avg, grade: res.length ? gradeFor(avg, ctx.grades).id : "—", passRate: res.filter(r => r.passed).length / Math.max(1, res.length) * 100, top: res[0]?.student.name || "—", topAvg: res[0]?.average || 0, teacher: ctx.teacherName(c.classTeacher) }; }).filter(r => r.students);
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
        slug: "subject-performance", title: "Subject Performance", category: "Exams & Results", icon: "book", description: "Average, highest, lowest and pass rate per subject.", filters: ["exam", "class", "level", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const ids = new Set(filterStudents(ctx, f).map(s => s.id));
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
        slug: "merit-list", title: "Merit List", category: "Exams & Results", icon: "award", description: "School-wide ranking of the highest-performing students.", filters: ["exam", "class", "level", "gender"],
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
        slug: "at-risk", title: "Students At Risk", category: "Exams & Results", icon: "alert", description: "Students below the pass mark or failing several subjects, for intervention.", filters: ["exam", "class", "level", "gender"],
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
        slug: "grade-distribution", title: "Grade Distribution", category: "Exams & Results", icon: "chart", description: "Number of students in each grade band, per class.", filters: ["exam", "level"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const all = computeResults(exam, ctx.students.filter(s => s.status === "Active"), ctx.results, ctx.grades);
            const rows = filterClasses(ctx, f).map(c => { const res = all.filter(r => r.student.classId === c.id); return { id: c.id, name: c.name, total: res.length, ...Object.fromEntries(ctx.grades.map(g => [g.id, res.filter(r => r.grade.id === g.id).length])) }; }).filter(r => r.total);
            return {
                kpis: [{ label: "Students Graded", value: all.length, hint: exam?.name }, ...ctx.grades.slice(0, 1).map(g => ({ label: `${g.id} Grades`, value: all.filter(r => r.grade.id === g.id).length, tone: "green" })), { label: "Passing Grades", value: all.filter(r => r.grade.id !== "F").length, tone: "blue" }, { label: "F Grades", value: all.filter(r => r.grade.id === "F").length, tone: "violet" }],
                charts: [{ title: "School-wide Grade Distribution", kind: "column", items: ctx.grades.map(g => ({ label: g.id, value: all.filter(r => r.grade.id === g.id).length, tone: g.id === "F" ? "bad" as const : undefined })) }],
                columns: [{ key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> }, ...ctx.grades.map(g => ({ key: g.id, header: g.id, align: "center" as const })), { key: "total", header: "Total", align: "center" }],
                rows,
            };
        },
    },
    {
        slug: "exam-progress", title: "Exam Progress", category: "Exams & Results", icon: "refresh", description: "Change in each student's average between two exams.", filters: ["class", "level", "gender"],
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
        slug: "attendance-summary", title: "Attendance Summary", category: "Attendance", icon: "calendar", description: "Attendance rate, absences and late arrivals per class for the term.", filters: ["level", "gender"],
        build: (ctx, f) => {
            const rows = filterClasses(ctx, f).map(c => { const list = ctx.students.filter(s => s.classId === c.id && s.status === "Active" && (!f.gender || s.gender === f.gender)).map(studentMetrics); const days = list.reduce((a, m) => a + m.schoolDays, 0); return { id: c.id, name: c.name, students: list.length, present: list.reduce((a, m) => a + m.present, 0), absent: list.reduce((a, m) => a + m.absent, 0), late: list.reduce((a, m) => a + m.late, 0), rate: list.reduce((a, m) => a + m.present, 0) / Math.max(1, days) * 100, chronic: list.filter(m => m.rate < 85).length }; }).filter(r => r.students);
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
        slug: "chronic-absence", title: "Chronic Absence", category: "Attendance", icon: "alert", description: "Students below 85% attendance with guardian contacts for follow-up.", filters: ["class", "level", "gender"],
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
        slug: "teacher-register", title: "Teacher Register", category: "HR", icon: "roles", description: "All teachers with subject, department, qualification and contacts.", filters: ["subject", "department", "gender", "status"],
        build: (ctx, f) => {
            const rows = ctx.teachers.filter(t => (!f.subject || t.subject === f.subject) && (!f.department || t.department === f.department) && (!f.gender || t.gender === f.gender) && (!f.status || t.status === f.status));
            return {
                kpis: [{ label: "Teachers", value: rows.length }, { label: "Male", value: rows.filter(t => t.gender === "Male").length, tone: "blue" }, { label: "Female", value: rows.filter(t => t.gender === "Female").length, tone: "violet" }, { label: "Departments", value: new Set(rows.map(t => t.department)).size, tone: "green" }],
                charts: [{ title: "Teachers by Department", kind: "donut", items: [...new Set(rows.map(t => t.department))].map(d => ({ label: d, value: rows.filter(t => t.department === d).length })), center: rows.length, caption: "Teachers" }],
                columns: [{ key: "id", header: "Employee ID" }, { key: "name", header: "Name", render: (t: any) => <b>{t.name}</b> }, { key: "gender", header: "Gender" }, { key: "subject", header: "Subject" }, { key: "department", header: "Department" }, { key: "qualification", header: "Qualification" }, { key: "phone", header: "Phone" }, { key: "email", header: "Email" }, { key: "joinDate", header: "Joined" }, { key: "status", header: "Status", render: (t: any) => statusPill(t.status, t.status === "Inactive") }],
                rows,
            };
        },
    },
    {
        slug: "teacher-workload", title: "Teacher Workload", category: "HR", icon: "clock", description: "Weekly periods per teacher from the timetable, against their maximum load.", filters: ["subject", "department"],
        build: (ctx, f) => {
            const rows = ctx.teachers.filter(t => t.status === "Active" && (!f.subject || t.subject === f.subject) && (!f.department || t.department === f.department)).map(t => { const mine = ctx.timetable.filter(s => s.teacherId === t.id); return { ...t, periods: mine.length, classes: new Set(mine.map(s => s.classId)).size, load: mine.length / t.maxPeriods * 100, perDay: DAYS.map(d => mine.filter(s => s.day === d).length).join(" / ") }; });
            return {
                kpis: [{ label: "Teachers", value: rows.length }, { label: "Total Periods", value: rows.reduce((a, r) => a + r.periods, 0), tone: "blue" }, { label: "Overloaded", value: rows.filter(r => r.periods > r.maxPeriods).length, tone: "violet" }, { label: "Average Load", value: pct(rows.reduce((a, r) => a + r.load, 0) / Math.max(1, rows.length), 0), tone: "green" }],
                charts: [{ title: "Periods per Week", kind: "bar", items: rows.map(r => ({ label: r.name, value: r.periods, hint: ` / ${r.maxPeriods}`, tone: r.periods > r.maxPeriods ? "bad" : "good" })) }],
                columns: [{ key: "id", header: "Employee ID" }, { key: "name", header: "Teacher", render: (r: any) => <b>{r.name}</b> }, { key: "subject", header: "Subject" }, { key: "periods", header: "Periods / Week", align: "center" }, { key: "maxPeriods", header: "Max", align: "center" }, { key: "load", header: "Load", value: (r: any) => Number(r.load.toFixed(0)), render: (r: any) => statusPill(pct(r.load, 0), r.load > 100, r.load < 50) }, { key: "classes", header: "Classes", align: "center" }, { key: "perDay", header: `Per Day (${DAYS.map(d => d.slice(0, 3)).join("/")})` }],
                rows, sort: { key: "periods", dir: "desc" },
            };
        },
    },
    {
        slug: "class-allocation", title: "Class Allocation", category: "HR", icon: "school", description: "Class teachers, rooms and the subject teachers assigned to each class.", filters: ["level"],
        build: (ctx, f) => {
            const rows = filterClasses(ctx, f).map((c: SchoolClass) => { const slots = ctx.timetable.filter(s => s.classId === c.id); return { id: c.id, name: c.name, room: c.room, classTeacher: ctx.teacherName(c.classTeacher), subjects: new Set(slots.map(s => s.subject)).size, teachers: [...new Set(slots.map(s => ctx.teacherName(s.teacherId)))].join(", "), periods: slots.length, free: DAYS.length * PERIODS.filter(p => !p.isBreak).length - slots.length }; });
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
        slug: "fee-collection", title: "Fee Collection", category: "Fees", icon: "money", description: "Expected, collected and outstanding fees per class for the term.", filters: ["level"],
        build: (ctx, f) => {
            const rows = filterClasses(ctx, f).map(c => { const list = ctx.students.filter(s => s.classId === c.id && s.status === "Active").map(studentMetrics); const expected = list.reduce((a, m) => a + m.expected, 0), paid = list.reduce((a, m) => a + m.paid, 0); return { id: c.id, name: c.name, students: list.length, fee: list[0]?.monthlyFee || 0, expected, paid, balance: expected - paid, rate: paid / Math.max(1, expected) * 100, cleared: list.filter(m => !m.balance).length }; }).filter(r => r.students);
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
        slug: "fee-defaulters", title: "Fee Defaulters", category: "Fees", icon: "alert", description: "Students with outstanding balances, sorted by amount owed.", filters: ["class", "level", "gender"],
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

    {
        slug: "exam-rankings", title: "Exam Rankings", category: "Exams & Results", icon: "award", description: "Top or last students of the school, of one class, or of every class.", filters: ["exam", "scope", "class", "rank", "limit", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const pool = ctx.students.filter(s => s.status === "Active" && (!f.gender || s.gender === f.gender));
            const school = computeResults(exam, pool, ctx.results, ctx.grades);
            const schoolPos = new Map(school.map(r => [r.id, r.position]));
            const limit = f.limit === "All" ? Infinity : Number(f.limit || 10);
            const bottom = f.rank === "Bottom";
            const pick = <T,>(list: T[]) => (bottom ? [...list].reverse() : list).slice(0, limit);
            const rankClass = (classId: string) => computeResults(exam, pool.filter(s => s.classId === classId), ctx.results, ctx.grades);
            const shape = (r: StudentResult, classPos: number) => ({ id: r.id, classPosition: classPos, schoolPosition: schoolPos.get(r.id) || 0, name: r.student.name, className: ctx.className(r.student.classId), gender: r.student.gender, total: r.total, average: r.average, grade: r.grade.id, result: r.passed ? "Pass" : "Fail" });
            const perClass = (classId: string) => { const list = rankClass(classId); return pick(list).map(r => shape(r, r.position)); };
            const rows = f.class ? perClass(f.class)
                : f.scope === "Each class" ? ctx.classes.flatMap(c => perClass(c.id))
                    : pick(school).map(r => shape(r, rankClass(r.student.classId).find(x => x.id === r.id)?.position || 0));
            const scope = f.class ? ctx.className(f.class) : f.scope === "Each class" ? "each class" : "the school";
            return {
                kpis: [{ label: "List", value: `${bottom ? "Last" : "Top"} ${f.limit === "All" ? "all" : limit} of ${scope}` }, { label: "Students Shown", value: rows.length }, { label: "Highest Average", value: rows.length ? pct(Math.max(...rows.map(r => r.average))) : "—", tone: "green" }, { label: "Lowest Average", value: rows.length ? pct(Math.min(...rows.map(r => r.average))) : "—", tone: "violet" }],
                charts: [],
                columns: [
                    { key: "classPosition", header: "Class Rank", render: (r: any) => ordinal(r.classPosition) },
                    { key: "schoolPosition", header: "School Rank", render: (r: any) => ordinal(r.schoolPosition) },
                    { key: "id", header: "Admission No" }, { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> }, { key: "className", header: "Class" }, { key: "gender", header: "Gender" },
                    { key: "total", header: "Total", align: "right" }, { key: "average", header: "Average", value: (r: any) => Number(r.average.toFixed(1)), render: (r: any) => pct(r.average) }, { key: "grade", header: "Grade" }, { key: "result", header: "Result" },
                ],
                rows,
            };
        },
    },
    {
        slug: "subject-toppers", title: "Subject Toppers", category: "Exams & Results", icon: "book", description: "Highest (or lowest) scoring students in every subject.", filters: ["exam", "class", "rank", "limit"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const limit = f.limit === "All" ? Infinity : Number(f.limit || 3);
            const ids = new Set(ctx.students.filter(s => s.status === "Active" && (!f.class || s.classId === f.class)).map(s => s.id));
            const rows = ctx.subjects.flatMap(subject => {
                const marks = ctx.results.filter(r => exam && r.examId === exam.id && r.subject === subject && ids.has(r.studentId)).sort((a, b) => f.rank === "Bottom" ? a.marks - b.marks : b.marks - a.marks).slice(0, limit);
                return marks.map((r, i) => { const s = ctx.students.find(x => x.id === r.studentId); return { id: `${subject}-${r.studentId}`, subject, place: i + 1, student: s?.name || r.studentId, className: ctx.className(s?.classId || ""), marks: r.marks, outOf: exam?.maxMarks || 100 }; });
            });
            return { kpis: [{ label: "Subjects", value: ctx.subjects.length }, { label: "Exam", value: exam?.name || "—" }], charts: [], columns: [{ key: "subject", header: "Subject", render: (r: any) => <b>{r.subject}</b> }, { key: "place", header: "Place", render: (r: any) => ordinal(r.place) }, { key: "student", header: "Student" }, { key: "className", header: "Class" }, { key: "marks", header: "Marks", align: "right" }, { key: "outOf", header: "Out Of", align: "right" }], rows };
        },
    },
    {
        slug: "results-sheet", title: "Exam Results Sheet", category: "Exams & Results", icon: "file", description: "Every student's marks per subject with total, average, grade and class rank.", filters: ["exam", "class", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const classes = f.class ? ctx.classes.filter(c => c.id === f.class) : ctx.classes;
            const rows = classes.flatMap(c => computeResults(exam, ctx.students.filter(s => s.status === "Active" && s.classId === c.id && (!f.gender || s.gender === f.gender)), ctx.results, ctx.grades).map(r => ({ id: r.id, className: c.name, position: r.position, name: r.student.name, ...Object.fromEntries(ctx.subjects.map(sub => [`m_${sub}`, r.marks[sub] ?? ""])), total: r.total, average: r.average, grade: r.grade.id, result: r.passed ? "Pass" : "Fail" })));
            return {
                kpis: [{ label: "Students", value: rows.length }, { label: "Passed", value: rows.filter(r => r.result === "Pass").length, tone: "green" }, { label: "Failed", value: rows.filter(r => r.result === "Fail").length, tone: "violet" }],
                charts: [],
                columns: [{ key: "className", header: "Class" }, { key: "position", header: "Rank", render: (r: any) => ordinal(r.position) }, { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> }, ...ctx.subjects.map(sub => ({ key: `m_${sub}`, header: sub, align: "right" as const })), { key: "total", header: "Total", align: "right" }, { key: "average", header: "Average", value: (r: any) => Number(r.average.toFixed(1)), render: (r: any) => pct(r.average) }, { key: "grade", header: "Grade" }, { key: "result", header: "Result" }],
                rows,
            };
        },
    },
    {
        slug: "student-statement", title: "Student Financial Statement", category: "Fees", icon: "file", description: "Every charge, discount and payment for a student with a running balance.", filters: ["student", "from", "to"],
        build: (ctx, f) => {
            const fmt = (n: number) => n ? money2(n) : "—";
            if (!f.student) {
                // All: one line per student with their account totals
                const rows = ctx.students.filter(s => s.status === "Active").map(s => { const t = statementTotals(ctx.statement(s).filter(l => inRange(l.date, "", f.to))); return { id: s.id, name: s.name, className: ctx.className(s.classId), guardian: s.guardian, phone: s.phone, ...t }; });
                return {
                    kpis: [{ label: "Students", value: rows.length }, { label: "Charged", value: money2(sum(rows, "charges")) }, { label: "Discounts", value: money2(sum(rows, "discounts")), tone: "blue" }, { label: "Paid", value: money2(sum(rows, "paid")), tone: "green" }, { label: "Balance Due", value: money2(sum(rows, "balance")), tone: "violet" }],
                    charts: [],
                    columns: [{ key: "id", header: "Admission No" }, { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> }, { key: "className", header: "Class" }, { key: "guardian", header: "Guardian" }, { key: "phone", header: "Phone" }, ...moneyCols(["charges", "Charged"], ["discounts", "Discounts"], ["paid", "Paid"], ["balance", "Balance"])],
                    rows, sort: { key: "balance", dir: "desc" },
                };
            }
            const student = ctx.students.find(s => s.id === f.student);
            const all = student ? ctx.statement(student) : [];
            const before = all.filter(l => f.from && l.date < f.from);
            const opening = before.reduce((a, l) => a + l.debit - l.credit, 0);
            let running = opening;
            const period = all.filter(l => inRange(l.date, f.from, f.to));
            const rows = [
                ...(f.from ? [{ id: "opening", date: f.from, ref: "", description: "Opening balance", debit: 0, credit: 0, balance: opening }] : []),
                ...period.map(l => { running += l.debit - l.credit; return { id: l.id, date: l.date, ref: l.ref, description: l.description, debit: l.debit, credit: l.credit, balance: running }; }),
            ];
            const t = statementTotals(period);
            const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
            return {
                kpis: [{ label: "Student", value: student ? `${student.name} (${student.id})` : "—" }, { label: "Class", value: student ? ctx.className(student.classId) : "—" }, { label: "Opening Balance", value: money2(opening) }, { label: "Charges", value: money2(t.charges) }, { label: "Discounts", value: money2(t.discounts), tone: "blue" }, { label: "Paid", value: money2(t.paid), tone: "green" }, { label: running > 0 ? "Balance Due" : running < 0 ? "Credit" : "Balance", value: money2(Math.abs(running)), tone: "violet" }],
                charts: [],
                columns: [
                    { key: "date", header: "Date", render: (r: any) => r.date ? shortDate(r.date) : "" },
                    { key: "ref", header: "Reference", render: (r: any) => r.ref || "—" },
                    { key: "description", header: "Description", render: (r: any) => r.id === "opening" ? <b>{r.description}</b> : r.description },
                    { key: "debit", header: "Debit", align: "right", value: (r: any) => r.debit, render: (r: any) => fmt(r.debit) },
                    { key: "credit", header: "Credit", align: "right", value: (r: any) => r.credit, render: (r: any) => fmt(r.credit) },
                    { key: "balance", header: "Balance", align: "right", value: (r: any) => r.balance, render: (r: any) => <b>{money2(r.balance)}</b> },
                ],
                rows,
            };
        },
    },
    /* ------------------------------------------------------------------ HR */
    {
        slug: "employee-list", title: "Employee List", category: "HR", icon: "users", description: "Teachers and staff with role, department, contacts and status.", filters: ["employee", "department"],
        build: (ctx, f) => {
            const rows = ctx.employees.filter(e => (!f.employee || e.id === f.employee) && (!f.department || e.department === f.department));
            return {
                kpis: [{ label: "Employees", value: rows.length }, { label: "Teachers", value: rows.filter(r => r.kind === "Teacher").length, tone: "green" }, { label: "Staff", value: rows.filter(r => r.kind === "Staff").length, tone: "blue" }, { label: "Inactive", value: rows.filter(r => r.status !== "Active").length, tone: "violet" }],
                charts: [],
                columns: [{ key: "id", header: "Employee ID" }, { key: "name", header: "Name", render: (r: any) => <b>{r.name}</b> }, { key: "kind", header: "Type" }, { key: "role", header: "Role" }, { key: "department", header: "Department" }, { key: "phone", header: "Phone" }, { key: "email", header: "Email" }, { key: "joinDate", header: "Joined" }, { key: "status", header: "Status" }],
                rows,
            };
        },
    },
    {
        slug: "payroll-summary", title: "Payroll Summary", category: "HR", icon: "money", description: "Payroll totals per department for the selected months.", filters: ["from", "to"],
        build: (ctx, f) => {
            const lines = ctx.payrollIn(f);
            const rows = [...new Set(lines.map(l => l.department))].map(department => { const list = lines.filter(l => l.department === department); return { id: department, department, employees: new Set(list.map(l => l.employeeId)).size, basic: sum(list, "basic"), allowances: sum(list, "allowances"), deductions: sum(list, "deductions"), net: sum(list, "net"), paid: list.filter(l => l.status === "Paid").reduce((a, l) => a + l.net, 0) }; });
            return {
                kpis: [{ label: "Gross Payroll", value: money2(sum(lines, "basic") + sum(lines, "allowances")) }, { label: "Deductions", value: money2(sum(lines, "deductions")), tone: "violet" }, { label: "Net Payroll", value: money2(sum(lines, "net")), tone: "green" }, { label: "Unpaid", value: money2(lines.filter(l => l.status !== "Paid").reduce((a, l) => a + l.net, 0)), tone: "blue" }],
                charts: [],
                columns: [{ key: "department", header: "Department", render: (r: any) => <b>{r.department}</b> }, { key: "employees", header: "Employees" }, ...moneyCols(["basic", "Basic"], ["allowances", "Allowances"], ["deductions", "Deductions"], ["net", "Net Pay"], ["paid", "Paid"])],
                rows,
            };
        },
    },
    {
        slug: "salary-payments", title: "Salary Payments", category: "HR", icon: "check", description: "Salaries paid to employees in the selected period.", filters: ["from", "to", "employee"],
        build: (ctx, f) => {
            const rows = ctx.payrollIn(f).filter(l => l.status === "Paid" && (!f.employee || l.employeeId === f.employee));
            return {
                kpis: [{ label: "Payments", value: rows.length }, { label: "Total Paid", value: money2(sum(rows, "net")), tone: "green" }, { label: "Employees Paid", value: new Set(rows.map(r => r.employeeId)).size, tone: "blue" }],
                charts: [],
                columns: [{ key: "id", header: "Payroll ID" }, { key: "date", header: "Paid On" }, { key: "period", header: "Period" }, { key: "name", header: "Employee", render: (r: any) => <b>{r.name}</b> }, { key: "department", header: "Department" }, { key: "method", header: "Method" }, ...moneyCols(["net", "Amount"])],
                rows,
            };
        },
    },
    {
        slug: "payroll-employee-detail", title: "Payroll Employee Detail", category: "HR", icon: "file", description: "Salary breakdown per month for each employee.", filters: ["from", "to", "employee"],
        build: (ctx, f) => {
            const rows = ctx.payrollIn(f).filter(l => !f.employee || l.employeeId === f.employee);
            return {
                kpis: [{ label: "Entries", value: rows.length }, { label: "Basic", value: money2(sum(rows, "basic")) }, { label: "Allowances", value: money2(sum(rows, "allowances")), tone: "green" }, { label: "Net Pay", value: money2(sum(rows, "net")), tone: "blue" }],
                charts: [],
                columns: [{ key: "period", header: "Period" }, { key: "name", header: "Employee", render: (r: any) => <b>{r.name}</b> }, { key: "role", header: "Role" }, ...moneyCols(["basic", "Basic"], ["allowances", "Allowances"], ["deductions", "Deductions"], ["net", "Net Pay"]), { key: "status", header: "Status" }],
                rows, sort: { key: "period", dir: "asc" },
            };
        },
    },
    {
        slug: "payroll-by-month", title: "Payroll by Month", category: "HR", icon: "calendar", description: "Monthly payroll totals.", filters: ["from", "to"],
        build: (ctx, f) => {
            const lines = ctx.payrollIn(f);
            const rows = [...new Set(lines.map(l => l.period))].sort().map(period => { const list = lines.filter(l => l.period === period); return { id: period, period, employees: list.length, gross: sum(list, "basic") + sum(list, "allowances"), deductions: sum(list, "deductions"), net: sum(list, "net"), paid: list.filter(l => l.status === "Paid").reduce((a, l) => a + l.net, 0) }; });
            return {
                kpis: [{ label: "Months", value: rows.length }, { label: "Net Payroll", value: money2(sum(rows, "net")), tone: "green" }, { label: "Paid", value: money2(sum(rows, "paid")), tone: "blue" }],
                charts: [],
                columns: [{ key: "period", header: "Month", render: (r: any) => <b>{r.period}</b> }, { key: "employees", header: "Employees" }, ...moneyCols(["gross", "Gross"], ["deductions", "Deductions"], ["net", "Net Pay"], ["paid", "Paid"])],
                rows,
            };
        },
    },

    /* ------------------------------------------------------------------ Financial */
    {
        slug: "balance-sheet", title: "Balance Sheet", category: "Financial", icon: "file", description: "Assets, liabilities and equity on a date.", filters: ["to"],
        build: (ctx, f) => {
            const totals = totalsByAccount(ctx.ledger.filter(l => inRange(l.date, "", f.to)));
            const surplus = totals.filter(t => t.type === "Income").reduce((a, t) => a + t.balance, 0) - totals.filter(t => t.type === "Expense").reduce((a, t) => a + t.balance, 0);
            const section = (type: AccountType) => totals.filter(t => t.type === type).map(t => ({ id: `${type}-${t.account}`, section: type === "Asset" ? "Assets" : type === "Liability" ? "Liabilities" : "Equity", account: t.account, amount: t.balance }));
            const rows = [...section("Asset"), ...section("Liability"), ...section("Equity"), { id: "surplus", section: "Equity", account: RETAINED, amount: surplus }];
            const assets = rows.filter(r => r.section === "Assets").reduce((a, r) => a + r.amount, 0), liabilities = rows.filter(r => r.section === "Liabilities").reduce((a, r) => a + r.amount, 0), equity = rows.filter(r => r.section === "Equity").reduce((a, r) => a + r.amount, 0);
            return {
                kpis: [{ label: "Total Assets", value: money2(assets) }, { label: "Total Liabilities", value: money2(liabilities), tone: "violet" }, { label: "Total Equity", value: money2(equity), tone: "green" }, { label: "Liabilities + Equity", value: money2(liabilities + equity), tone: "blue" }],
                charts: [],
                columns: [{ key: "section", header: "Section", render: (r: any) => <b>{r.section}</b> }, { key: "account", header: "Account" }, ...moneyCols(["amount", "Amount"])],
                rows,
            };
        },
    },
    {
        slug: "income-expenditure", title: "Income & Expenditure", category: "Financial", icon: "chart", description: "Income against expenses for the period (the school's profit and loss).", filters: ["from", "to"],
        build: (ctx, f) => {
            const totals = totalsByAccount(ctx.ledger.filter(l => inRange(l.date, f.from, f.to))).filter(t => t.type === "Income" || t.type === "Expense");
            const income = totals.filter(t => t.type === "Income").reduce((a, t) => a + t.balance, 0), expense = totals.filter(t => t.type === "Expense").reduce((a, t) => a + t.balance, 0);
            return {
                kpis: [{ label: "Income", value: money2(income), tone: "green" }, { label: "Expenditure", value: money2(expense), tone: "violet" }, { label: income >= expense ? "Surplus" : "Deficit", value: money2(Math.abs(income - expense)), tone: "blue" }],
                charts: [],
                columns: [{ key: "type", header: "Type", render: (r: any) => <b>{r.type}</b> }, { key: "account", header: "Account" }, ...moneyCols(["balance", "Amount"])],
                rows: totals.map(t => ({ id: t.account, ...t })),
            };
        },
    },
    {
        slug: "cash-flow", title: "Cash Flow Statement", category: "Financial", icon: "refresh", description: "Money received and paid out in the period, with opening and closing cash.", filters: ["from", "to"],
        build: (ctx, f) => {
            const cash = (l: LedgerLine) => isCashAccount(l.account, l.type);
            const opening = ctx.ledger.filter(l => cash(l) && f.from && l.date < f.from).reduce((a, l) => a + l.debit - l.credit, 0);
            // group cash movements by the other side of each entry (transfers between money accounts cancel out)
            const groups = new Map<string, number>();
            ctx.ledger.filter(l => inRange(l.date, f.from, f.to) && !cash(l)).forEach(l => {
                const pair = ctx.ledger.find(o => o.ref === l.ref && o.id.slice(0, -1) === l.id.slice(0, -1) && o.id !== l.id);
                if (!pair || !cash(pair)) return;
                const label = l.account === AR ? "Fees received (tuition)" : l.account === AP ? "Expenses paid" : l.account === SALARIES_PAYABLE ? "Salaries paid" : l.account;
                groups.set(label, (groups.get(label) || 0) + (pair.debit - pair.credit));
            });
            const rows = [...groups.entries()].map(([item, amount]) => ({ id: item, flow: amount >= 0 ? "Inflow" : "Outflow", item, amount }));
            const inflow = rows.filter(r => r.amount > 0).reduce((a, r) => a + r.amount, 0), outflow = -rows.filter(r => r.amount < 0).reduce((a, r) => a + r.amount, 0);
            return {
                kpis: [{ label: "Opening Cash", value: money2(opening) }, { label: "Cash In", value: money2(inflow), tone: "green" }, { label: "Cash Out", value: money2(outflow), tone: "violet" }, { label: "Closing Cash", value: money2(opening + inflow - outflow), tone: "blue" }],
                charts: [],
                columns: [{ key: "flow", header: "Flow", render: (r: any) => <b>{r.flow}</b> }, { key: "item", header: "Item" }, ...moneyCols(["amount", "Amount"])],
                rows: rows.sort((a, b) => b.amount - a.amount),
            };
        },
    },
    {
        slug: "account-balances", title: "Account Balances", category: "Financial", icon: "wallet", description: "Balance of every cash, wallet and bank account on a date.", filters: ["to"],
        build: (ctx, f) => {
            const rows = totalsByAccount(ctx.ledger.filter(l => inRange(l.date, "", f.to) && isCashAccount(l.account, l.type))).map(t => ({ id: t.account, ...t }));
            return { kpis: [{ label: "Accounts", value: rows.length }, { label: "Total Balance", value: money2(sum(rows, "balance")), tone: "green" }], charts: [], columns: [{ key: "account", header: "Account", render: (r: any) => <b>{r.account}</b> }, ...moneyCols(["debit", "Money In"], ["credit", "Money Out"], ["balance", "Balance"])], rows };
        },
    },
    {
        slug: "expense-summary", title: "Expense Summary", category: "Financial", icon: "money", description: "Approved expenses by charge for the period.", filters: ["from", "to", "charge"],
        build: (ctx, f) => {
            const list = ctx.expenses.filter(e => e.status === "Approved" && inRange(String(e.date), f.from, f.to) && (!f.charge || e.chargeId === f.charge));
            const rows = ctx.expenseCharges.map(c => { const items = list.filter(e => e.chargeId === c.id); return { id: c.id, charge: String(c.name), category: String(c.category), count: items.length, amount: items.reduce((a, e) => a + Number(e.amount), 0) }; }).filter(r => r.count);
            return { kpis: [{ label: "Expenses", value: list.length }, { label: "Total", value: money2(sum(rows, "amount")), tone: "violet" }], charts: [], columns: [{ key: "charge", header: "Charge", render: (r: any) => <b>{r.charge}</b> }, { key: "category", header: "Category" }, { key: "count", header: "Count" }, ...moneyCols(["amount", "Amount"])], rows, sort: { key: "amount", dir: "desc" } };
        },
    },
    {
        slug: "accounts-receivable", title: "Accounts Receivable", category: "Financial", icon: "users", description: "Fees owed by students.", filters: ["class"],
        build: (ctx, f) => {
            const rows = ctx.students.filter(s => s.status === "Active" && (!f.class || s.classId === f.class)).map(s => ({ s, t: statementTotals(ctx.statement(s)) })).filter(r => r.t.balance > 0.001).map(({ s, t }) => ({ id: s.id, name: s.name, class: ctx.className(s.classId), guardian: s.guardian, phone: s.phone, billed: t.charges - t.discounts, paid: t.paid, balance: t.balance }));
            return { kpis: [{ label: "Students Owing", value: rows.length }, { label: "Total Receivable", value: money2(sum(rows, "balance")), tone: "violet" }], charts: [], columns: [{ key: "id", header: "Admission No" }, { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> }, { key: "class", header: "Class" }, { key: "guardian", header: "Guardian" }, { key: "phone", header: "Phone" }, ...moneyCols(["billed", "Billed"], ["paid", "Paid"], ["balance", "Balance"])], rows, sort: { key: "balance", dir: "desc" } };
        },
    },
    {
        slug: "accounts-payable", title: "Accounts Payable", category: "Financial", icon: "alert", description: "Approved expenses and salaries not yet paid.", filters: [],
        build: ctx => {
            const expenses = ctx.expenses.filter(e => e.status === "Approved").map(e => { const paid = ctx.expensePayments.filter(p => p.expenseId === e.id && p.status !== "Inactive").reduce((a, p) => a + Number(p.amount), 0); return { id: String(e.id), type: "Expense", payee: String(e.title), date: String(e.date), amount: Number(e.amount), paid, balance: Number(e.amount) - paid }; });
            const salaries = ctx.payrollIn({ from: "", to: "" } as Record<FilterKey, string>).filter(l => l.status !== "Paid").map(l => ({ id: l.id, type: "Salary", payee: l.name, date: l.date, amount: l.net, paid: 0, balance: l.net }));
            const rows = [...expenses, ...salaries].filter(r => r.balance > 0.001);
            return { kpis: [{ label: "Unpaid Items", value: rows.length }, { label: "Total Payable", value: money2(sum(rows, "balance")), tone: "violet" }], charts: [], columns: [{ key: "id", header: "Ref" }, { key: "type", header: "Type" }, { key: "payee", header: "Payee / Item", render: (r: any) => <b>{r.payee}</b> }, { key: "date", header: "Date" }, ...moneyCols(["amount", "Amount"], ["paid", "Paid"], ["balance", "Balance"])], rows, sort: { key: "date", dir: "asc" } };
        },
    },
    {
        slug: "account-statement", title: "Account Statement", category: "Financial", icon: "logs", description: "Every movement on one account with a running balance.", filters: ["account", "from", "to"],
        build: (ctx, f) => {
            const account = f.account || ctx.defaultAccount;
            const all = ctx.ledger.filter(l => l.account === account);
            const type = all[0]?.type || "Asset";
            const opening = all.filter(l => f.from && l.date < f.from).reduce((a, l) => a + signedBalance(type, l.debit, l.credit), 0);
            let running = opening;
            const rows = [{ id: "opening", date: f.from || "", ref: "", description: "Opening balance", debit: 0, credit: 0, balance: opening }, ...all.filter(l => inRange(l.date, f.from, f.to)).map(l => { running += signedBalance(type, l.debit, l.credit); return { id: l.id, date: l.date, ref: l.ref, description: l.description, debit: l.debit, credit: l.credit, balance: running }; })];
            return { kpis: [{ label: "Account", value: account }, { label: "Opening", value: money2(opening) }, { label: "Closing", value: money2(running), tone: "green" }], charts: [], columns: [{ key: "date", header: "Date" }, { key: "ref", header: "Ref" }, { key: "description", header: "Description" }, ...moneyCols(["debit", "Debit"], ["credit", "Credit"], ["balance", "Balance"])], rows };
        },
    },
    {
        slug: "trial-balance", title: "Trial Balance", category: "Financial", icon: "sort", description: "Debit and credit balance of every account on a date.", filters: ["to"],
        build: (ctx, f) => {
            const rows = totalsByAccount(ctx.ledger.filter(l => inRange(l.date, "", f.to))).map(t => { const net = t.debit - t.credit; return { id: t.account, account: t.account, type: t.type, debit: net > 0 ? net : 0, credit: net < 0 ? -net : 0 }; });
            const debit = sum(rows, "debit"), credit = sum(rows, "credit");
            return { kpis: [{ label: "Total Debit", value: money2(debit) }, { label: "Total Credit", value: money2(credit), tone: "green" }, { label: "Difference", value: money2(Math.abs(debit - credit)), tone: Math.abs(debit - credit) < 0.01 ? "blue" : "violet" }], charts: [], columns: [{ key: "account", header: "Account", render: (r: any) => <b>{r.account}</b> }, { key: "type", header: "Type" }, ...moneyCols(["debit", "Debit"], ["credit", "Credit"])], rows };
        },
    },
    {
        slug: "general-ledger", title: "General Ledger", category: "Financial", icon: "book", description: "All journal lines for the period.", filters: ["from", "to", "account"],
        build: (ctx, f) => {
            const rows = ctx.ledger.filter(l => inRange(l.date, f.from, f.to) && (!f.account || l.account === f.account));
            return { kpis: [{ label: "Lines", value: rows.length }, { label: "Total Debit", value: money2(sum(rows, "debit")) }, { label: "Total Credit", value: money2(sum(rows, "credit")), tone: "green" }], charts: [], columns: [{ key: "date", header: "Date" }, { key: "ref", header: "Ref" }, { key: "account", header: "Account", render: (r: any) => <b>{r.account}</b> }, { key: "description", header: "Description" }, ...moneyCols(["debit", "Debit"], ["credit", "Credit"])], rows };
        },
    },
];

/** Legacy sidebar paths map onto the new report slugs. */
const LEGACY: Record<string, string> = { students: "student-register", attendance: "attendance-summary", exams: "class-performance", finance: "fee-collection", staff: "teacher-register" };
const CATEGORY_ICONS: Record<string, IconName> = { Students: "users", "Exams & Results": "award", Attendance: "calendar", HR: "roles", Fees: "money", Financial: "wallet" };

export default function Reports() {
    const { slug } = useParams();
    const { pathname } = useLocation();
    const key = slug || pathname.split("/")[2] || "";
    const report = REPORTS.find(r => r.slug === (LEGACY[key] || key));
    return report ? <ReportView key={report.slug} report={report}/> : <ReportHub/>;
}

const EMPTY_FILTERS: Record<FilterKey, string> = { class: "", level: "", gender: "", exam: "", status: "", subject: "", department: "", from: "", to: "", employee: "", account: "", charge: "", student: "", scope: "", rank: "", limit: "" };
const DATE_KEYS: FilterKey[] = ["from", "to"];
const FILTER_LABELS: Record<FilterKey, string> = { class: "Class", level: "Level", gender: "Gender", exam: "Exam", status: "Status", subject: "Subject", department: "Department", from: "From Date", to: "To Date", employee: "Employee", account: "Account", charge: "Expense Charge", student: "Student", scope: "Ranking Scope", rank: "Top / Last", limit: "How Many" };
/** Filters that have a sensible default instead of "all". */
const DEFAULT_LABELS: Partial<Record<FilterKey, string>> = { scope: "Whole school", rank: "Top (best first)", limit: "10" };

/** Dropdown choices for every report filter. */
function filterOptions(ctx: Ctx): Record<FilterKey, { value: string; label: string }[]> {
    return {
        class: ctx.classes.map(c => ({ value: c.id, label: c.name })),
        gender: ["Male", "Female"].map(g => ({ value: g, label: g })),
        exam: ctx.exams.map(e => ({ value: e.id, label: e.name })),
        status: ["Active", "Inactive"].map(s => ({ value: s, label: s })),
        subject: ctx.subjects.map(s => ({ value: s, label: s })),
        level: [...new Set(ctx.classes.map(c => c.level))].map(l => ({ value: l, label: l })),
        department: [...new Set(ctx.employees.map(e => e.department).filter(Boolean))].map(d => ({ value: d, label: d })),
        employee: ctx.employees.map(e => ({ value: e.id, label: `${e.name} (${e.id})` })),
        account: ctx.accountNames.map(a => ({ value: a, label: a })),
        charge: ctx.expenseCharges.map(c => ({ value: String(c.id), label: String(c.name) })),
        student: [...ctx.students].filter(s => s.status === "Active").sort((a, b) => a.name.localeCompare(b.name)).map(s => ({ value: s.id, label: `${s.name} – ${ctx.className(s.classId)} (${s.id})` })),
        scope: [{ value: "Each class", label: "Each class (separately)" }],
        rank: [{ value: "Bottom", label: "Last (lowest first)" }],
        limit: ["3", "5", "20", "All"].map(v => ({ value: v, label: v })),
        from: [], to: [],
    };
}

/** Reports Control Center: one tab per module, each report is an accordion card with its filters and a Show button. */
function ReportHub() {
    const navigate = useNavigate();
    const ctx = useReportData();
    const options = filterOptions(ctx);
    const categories = [...new Set(REPORTS.map(r => r.category))];
    const [tab, setTab] = useState(categories[0]);
    const [open, setOpen] = useState<string>(REPORTS.find(r => r.category === categories[0])?.slug || "");
    const [values, setValues] = useState<Record<string, Record<string, string>>>({});
    const [preview, setPreview] = useState<{ report: ReportDef; filters: Record<string, string> } | null>(null);
    const items = REPORTS.filter(r => r.category === tab);
    const columns = [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)];
    const choose = (category: string) => { setTab(category); setOpen(REPORTS.find(r => r.category === category)?.slug || ""); };
    // date fields start on the first day of two months ago and end today
    const today = new Date().toISOString().slice(0, 10);
    const startDate = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 2); return d.toISOString().slice(0, 10); })();
    // a student statement starts at the beginning of the billing term so every charge is listed
    const valuesFor = (report: ReportDef): Record<string, string> => ({ ...(report.filters.includes("from") ? { from: report.slug === "student-statement" ? billingStart() : startDate } : {}), ...(report.filters.includes("to") ? { to: today } : {}), ...values[report.slug] });
    const pickers = (report: ReportDef) => report.filters.filter(k => !DATE_KEYS.includes(k));
    const hint = (report: ReportDef) => {
        const dates = report.filters.includes("from") ? "Between two dates" : report.filters.includes("to") ? "As of date" : "";
        const picks = pickers(report).map(k => FILTER_LABELS[k]);
        return [dates, ...picks].filter(Boolean).join(" + ") + (picks.length ? " + Show / All" : dates ? "" : "Single action report");
    };
    const show = (report: ReportDef, all = false) => {
        const current = valuesFor(report);
        if (current.from && current.to && current.from > current.to) return;
        const picked = Object.fromEntries(Object.entries(current).filter(([k, v]) => v && (!all || DATE_KEYS.includes(k as FilterKey))));
        setPreview({ report, filters: picked });
    };
    const card = (report: ReportDef) => {
        const isOpen = open === report.slug;
        const current = valuesFor(report);
        const set = (key: string, value: string) => setValues(all => ({ ...all, [report.slug]: { ...current, [key]: value } }));
        const badRange = !!(current.from && current.to && current.from > current.to);
        return <section key={report.slug} className={`rc-card ${isOpen ? "is-open" : ""}`}>
            <button type="button" className="rc-card-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : report.slug)}>
                <span><b>{report.title}</b><small>{hint(report)}</small></span>
                <Icon name="chevron" size={18}/>
            </button>
            {isOpen && <div className="rc-card-body">
                {report.filters.length > 0 && <div className="rc-fields">{report.filters.map(key => <label key={key} className="field">
                    <span>{FILTER_LABELS[key]}</span>
                    {DATE_KEYS.includes(key) ? <input type="date" value={current[key] || ""} max={key === "from" ? current.to || undefined : undefined} min={key === "to" ? current.from || undefined : undefined} onChange={e => set(key, e.target.value)}/>
                        : <select value={current[key] || ""} onChange={e => set(key, e.target.value)}>
                            {key === "exam" ? <><option value="">{ctx.exams[0]?.name || "Latest exam"}</option>{options.exam.slice(1).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</>
                                : <><option value="">{key === "account" && report.slug === "account-statement" ? ctx.defaultAccount || "Select account" : DEFAULT_LABELS[key] || (key === "student" ? "All students (summary)" : `Select ${FILTER_LABELS[key]}`)}</option>{options[key].map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</>}
                        </select>}
                </label>)}</div>}
                {badRange && <p className="rc-error">From date must be before To date.</p>}
                <div className="rc-actions">
                    <button type="button" className="rc-show" disabled={badRange} onClick={() => show(report)}>Show</button>
                    {pickers(report).length > 0 && report.slug !== "account-statement" && <button type="button" className="rc-all" disabled={badRange} onClick={() => show(report, true)}>All</button>}
                </div>
            </div>}
        </section>;
    };
    return <div className="operations-page report-hub rc-page">
        <header className="rc-hero"><span>School Management</span><h1>Reports Control Center</h1><p>Choose a module, open a report, set its filters and press Show to preview, print or export.</p></header>
        <section className="rc-board">
            <nav className="rc-tabs" role="tablist">{categories.map(category => <button key={category} type="button" role="tab" aria-selected={tab === category} className={tab === category ? "active" : ""} onClick={() => choose(category)}><Icon name={CATEGORY_ICONS[category] || "logs"} size={16}/>{category}</button>)}</nav>
            <div className="rc-grid">{columns.map((list, i) => <div key={i} className="rc-col">{list.map(card)}</div>)}</div>
        </section>
        {preview && <ReportPreview report={preview.report} picked={preview.filters} ctx={ctx} onClose={() => setPreview(null)}/>}
    </div>;
}

const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "SC";

/** Report Preview modal: printable document view of a report with PDF / Print / Excel. */
function ReportPreview({ report, picked, ctx, onClose }: { report: ReportDef; picked: Record<string, string>; ctx: Ctx; onClose: () => void }) {
    const [full, setFull] = useState(false);
    const filters = { ...EMPTY_FILTERS, ...picked } as Record<FilterKey, string>;
    const built = useMemo(() => report.build(ctx, filters), [report, picked]); // eslint-disable-line react-hooks/exhaustive-deps
    const sheet = useMemo(() => sheetFromColumns(built.columns, built.rows), [built]);
    // same columns as the export; numbers are right-aligned like a printed statement
    const shownColumns = built.columns.filter(c => c.exportable !== false);
    const numeric = shownColumns.map((_, j) => sheet.rows.length > 0 && sheet.rows.every(r => typeof r[j] === "number"));
    const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-US");
    const dateText = filters.from || filters.to ? (filters.from && filters.to ? `${fmtDate(filters.from)} - ${fmtDate(filters.to)}` : filters.to ? `As of ${fmtDate(filters.to)}` : `From ${fmtDate(filters.from)}`) : "";
    const filterText = [dateText, ...report.filters.filter(k => !DATE_KEYS.includes(k)).map(key => {
        const value = filters[key];
        if (key === "student") return value ? ctx.students.find(s => s.id === value)?.name || value : "All Students";
        if (key === "scope" || key === "rank" || key === "limit") return key === "limit" ? `${filters.rank === "Bottom" ? "Last" : "Top"} ${value || "10"}` : key === "scope" ? (filters.class ? "" : value || "Whole school") : "";
        if (key === "employee") return value ? ctx.employees.find(e => e.id === value)?.name || value : "All Employees";
        if (key === "charge") return value ? String(ctx.expenseCharges.find(c => c.id === value)?.name || value) : "All Charges";
        if (key === "account") return value || (report.slug === "account-statement" ? ctx.defaultAccount : "All Accounts");
        if (key === "exam") return ctx.exams.find(e => e.id === value)?.name || ctx.exams[0]?.name || "";
        return value ? (key === "class" ? ctx.className(value) : value) : `All ${({ class: "Classes", status: "Statuses" } as Record<string, string>)[key] || FILTER_LABELS[key] + "s"}`;
    })].filter(Boolean).join(" · ") || "All records";
    const profile = useOptionalOrganization()?.organization;
    const org = { name: profile?.name, lightLogo: { src: profile?.logo_url } };
    const school = org.name || "School";
    const kpis = built.kpis.filter(k => typeof k.value === "string" || typeof k.value === "number");
    const note = `${filterText} — ${built.rows.length} rows`;
    const printed = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    useEffect(() => { const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", esc); document.body.classList.add("modal-open"); return () => { document.removeEventListener("keydown", esc); document.body.classList.remove("modal-open"); }; }, [onClose]);
    return createPortal(<div className="modal-layer rp-layer" role="dialog" aria-modal="true" aria-label={`${report.title} preview`}>
        <button className="modal-backdrop" onClick={onClose} aria-label="Close preview"/>
        <div className={`rp-modal ${full ? "is-full" : ""}`}>
            <header className="rp-head"><h2>Report Preview</h2><div><button type="button" className="rp-full" onClick={() => setFull(!full)}><Icon name={full ? "close" : "sort"} size={14}/> {full ? "Exit Full" : "Full"}</button><button type="button" className="rp-close" onClick={onClose} aria-label="Close"><Icon name="close" size={18}/></button></div></header>
            <div className="rp-body">
                <div className="rp-actions">
                    <button type="button" className="rp-btn" onClick={() => exportPdf(fileStamp(report.title), report.title, sheet, note)}><Icon name="file" size={16}/> Export PDF</button>
                    <button type="button" className="rp-btn primary" onClick={() => printSheet(report.title, sheet, note, kpis.map(k => ({ label: k.label, value: k.value as string })))}><Icon name="printer" size={16}/> Print</button>
                    <button type="button" className="rp-btn" onClick={() => exportSheet("xlsx", report.title, sheet)}><Icon name="download" size={16}/> Export Excel</button>
                </div>
                <article className="rp-doc">
                    <div className="rp-doc-top">
                        <div className="rp-brand">{org.lightLogo?.src ? <img src={org.lightLogo.src} alt=""/> : <span>{initialsOf(school)}</span>}<div><b>{school}</b><small>{report.title} · {filterText}</small></div></div>
                        <div className="rp-meta">Print Date: {printed}<br/>Academic Year: {ACADEMIC_YEAR}</div>
                    </div>
                    <div className="rp-doc-body">
                        <h3>{report.title}</h3>
                        <p className="rp-sub">{filterText}</p>
                        {kpis.length > 0 && <div className="rp-kpis">{kpis.map(k => <div key={k.label}><small>{k.label}</small><b>{k.value}</b></div>)}</div>}
                        <div className="rp-table"><table>
                            <thead><tr>{shownColumns.map((c, j) => <th key={c.key} className={numeric[j] ? "num" : ""}>{c.header}</th>)}</tr></thead>
                            <tbody>{built.rows.map((row, i) => <tr key={row.id}>{shownColumns.map((c, j) => { const raw = sheet.rows[i]?.[j]; return <td key={c.key} className={numeric[j] ? "num" : ""}>{c.render ? c.render(row, i) : raw === "" || raw === null || raw === undefined ? "—" : String(raw)}</td>; })}</tr>)}
                                {!built.rows.length && <tr><td colSpan={shownColumns.length} className="rp-empty">No records for these filters.</td></tr>}</tbody>
                        </table></div>
                        <p className="rp-count">{built.rows.length} record{built.rows.length === 1 ? "" : "s"}</p>
                    </div>
                </article>
            </div>
        </div>
    </div>, document.body);
}

function ReportView({ report }: { report: ReportDef }) {
    const navigate = useNavigate();
    const ctx = useReportData();
    const { search } = useLocation();
    // filters chosen on the Reports Control Center arrive in the URL
    const [picked, setFilters] = useState<Record<string, string>>(() => Object.fromEntries([...new URLSearchParams(search)].filter(([k]) => report.filters.includes(k as FilterKey))));
    const filters = { ...EMPTY_FILTERS, ...picked } as Record<FilterKey, string>;
    const built = useMemo(() => report.build(ctx, filters), [report, ctx.students, ctx.teachers, ctx.classes, ctx.exams, ctx.results, ctx.grades, ctx.timetable, ctx.attendance, ctx.feePayments, picked]); // eslint-disable-line react-hooks/exhaustive-deps
    const filterText = (Object.entries(filters) as [FilterKey, string][]).filter(([, v]) => v).map(([k, v]) => k === "class" ? ctx.className(v) : k === "exam" ? ctx.exams.find(e => e.id === v)?.name : v).join(" · ");
    const shown = useRef<{ id: string }[]>(built.rows);
    const plainKpis = built.kpis.map(k => ({ label: k.label, value: typeof k.value === "string" || typeof k.value === "number" ? k.value : "" }));
    // exports follow the table: filters, search text, sort order and any ticked rows
    const exportReport = (format: ExportFormat) => {
        const sheet = sheetFromColumns(built.columns, shown.current);
        const note = `${filterText || "All records"} - ${shown.current.length} rows`;
        if (format === "print") printSheet(report.title, sheet, note, plainKpis);
        else if (format === "pdf") exportPdf(fileStamp(report.title), report.title, sheet, note);
        else exportSheet(format, report.title, sheet);
    };
    const options = filterOptions(ctx);
    const filterDefs: FilterDef[] = report.filters.filter(key => !DATE_KEYS.includes(key)).map(key => key === "exam"
        ? { key, label: "Exam", allLabel: `${ctx.exams[0]?.name || "Exam"} (default)`, options: options.exam.slice(1) }
        : { key, label: FILTER_LABELS[key], options: options[key] });

    return <div className="operations-page report-view">
        <PageHead title={report.title} breadcrumb="Reports" description={report.description} onExport={exportReport}>
            <button className="btn btn-light" onClick={() => navigate("/reports")}><Icon name="arrowLeft" size={15}/> All Reports</button>
        </PageHead>
        <div className="report-switcher no-print">{REPORTS.filter(r => r.category === report.category).map(r => <Link key={r.slug} to={`/reports/${r.slug}`} className={r.slug === report.slug ? "active" : ""}>{r.title}</Link>)}</div>

        <KpiRow items={built.kpis}/>
        {built.charts.length > 0 && <div className={`report-charts ${built.charts.length === 1 ? "single" : ""}`}>{built.charts.map(chart => <section key={chart.title} className="panel">
            <div className="panel-heading"><div><h2>{chart.title}</h2>{chart.subtitle && <p>{chart.subtitle}</p>}</div></div>
            {chart.kind === "bar" ? <BarList items={chart.items} max={chart.max} suffix={chart.suffix} decimals={chart.decimals}/> : chart.kind === "column" ? <ColumnChart items={chart.items} suffix={chart.suffix}/> : <Donut items={chart.items} center={chart.center} caption={chart.caption}/>}
        </section>)}</div>}
        <DataTable rows={built.rows} columns={built.columns} title={report.title} viewRef={shown} filters={<FilterBar filters={filterDefs} values={picked} onChange={setFilters}/>} selectable initialSort={built.sort} pageSize={25}/>
    </div>;
}
