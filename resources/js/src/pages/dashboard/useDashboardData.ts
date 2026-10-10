import { useMemo } from "react";
import { computeResults } from "../../lib/analytics";
import { ACADEMIC_YEAR, studentMetrics, todayIso, useDb } from "../../lib/schoolData";

type Db = ReturnType<typeof useDb>["db"];
type DayCounts = { present: number; absent: number; late: number; excused: number };

/** Derives every figure the dashboard shows from the local school database. */
export function computeDashboard(db: Db) {
    const { students, teachers, staff, classes, attendance, feePayments, expenses, expensePayments, exams, results, grades, academicYears } = db;
    const active = students.filter(s => s.status === "Active");
    const yearStart = String(academicYears.find(y => y.id === ACADEMIC_YEAR)?.startDate || "2026-09-01");
    const month = todayIso().slice(0, 7);

    // attendance by day (most recent recorded days)
    const dates = [...new Set(attendance.map(a => a.date))].sort();
    const byDate = new Map<string, DayCounts>();
    attendance.forEach(a => {
        const d = byDate.get(a.date) || { present: 0, absent: 0, late: 0, excused: 0 };
        if (a.status === "Present") d.present++; else if (a.status === "Late") d.late++; else if (a.status === "Absent") d.absent++; else d.excused++;
        byDate.set(a.date, d);
    });
    const marked = (d: string) => { const x = byDate.get(d)!; return x.present + x.late + x.absent + x.excused; };
    const full = dates.filter(d => marked(d) >= active.length * 0.5);
    const latest = full[full.length - 1] ?? dates[dates.length - 1], previous = full[full.length - 2];
    const rateOn = (d?: string) => {
        const x = d ? byDate.get(d) : undefined;
        return x ? (x.present + x.late) / Math.max(1, x.present + x.late + x.absent + x.excused) * 100 : 0;
    };

    // fees and expenses
    const metrics = active.map(s => ({ s, m: studentMetrics(s) }));
    const paid = feePayments.filter(p => p.status === "Paid");
    const approved = expenses.filter(e => e.status === "Approved");
    // income = fee receipts, expense = approved expenses; week = last 7 days including today
    const todayDate = todayIso();
    const weekStart = (() => {
        const d = new Date(todayDate + "T00:00:00");
        d.setDate(d.getDate() - 6);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    })();
    const sumBetween = (list: typeof paid, from: string, to: string) => {
        const hit = list.filter(x => String(x.date) >= from && String(x.date) <= to);
        return { total: hit.reduce((a, x) => a + Number(x.amount || 0), 0), count: hit.length };
    };
    const monthEnd = `${month}-31`;
    // A/P: approved or pending expenses not yet covered by a paid expense payment
    const settled = new Map<string, number>();
    expensePayments.filter(p => p.status === "Paid").forEach(p => settled.set(String(p.expenseId), (settled.get(String(p.expenseId)) || 0) + Number(p.amount || 0)));
    const payables = expenses
        .filter(e => e.status !== "Rejected")
        .map(e => Math.max(0, Number(e.amount || 0) - (settled.get(e.id) || 0)))
        .filter(b => b > 0);

    // results — latest exam that has marks
    const exam = [...exams].reverse().find(e => results.some(r => r.examId === e.id));
    const ranked = computeResults(exam, active, results, grades);
    const classPerf = classes
        .map(c => {
            const list = ranked.filter(r => r.student.classId === c.id);
            return { name: c.name, avg: list.reduce((a, r) => a + r.average, 0) / Math.max(1, list.length), n: list.length };
        })
        .filter(c => c.n)
        .sort((a, b) => b.avg - a.avg);

    return {
        active, teachers: teachers.filter(t => t.status === "Active"), staff: staff.filter(s => s.status === "Active"), classes,
        male: active.filter(s => s.gender === "Male").length, female: active.filter(s => s.gender === "Female").length,
        newAdmissions: students.filter(s => s.admissionDate >= yearStart).length,
        latest,
        today: latest ? byDate.get(latest)! : { present: 0, absent: 0, late: 0, excused: 0 },
        rate: rateOn(latest),
        rateChange: rateOn(latest) - rateOn(previous),
        series: (full.length ? full : dates).map(d => ({ date: d, ...byDate.get(d)! })),
        outstanding: metrics.reduce((a, x) => a + x.m.balance, 0),
        income: { today: sumBetween(paid, todayDate, todayDate), week: sumBetween(paid, weekStart, todayDate), month: sumBetween(paid, `${month}-01`, monthEnd) },
        expense: { today: sumBetween(approved, todayDate, todayDate), week: sumBetween(approved, weekStart, todayDate), month: sumBetween(approved, `${month}-01`, monthEnd) },
        payable: { total: payables.reduce((a, b) => a + b, 0), count: payables.length },
        exam, ranked, classPerf,
        chronic: metrics.filter(x => x.m.schoolDays && x.m.rate < 85).sort((a, b) => a.m.rate - b.m.rate),
        recentAdmissions: [...students].sort((a, b) => b.admissionDate.localeCompare(a.admissionDate)).slice(0, 5),
        recentPayments: paid.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6),
    };
}

export type DashboardData = ReturnType<typeof computeDashboard>;

/** Dashboard figures, recomputed whenever the school database changes. */
export function useDashboardData() {
    const { db, version } = useDb();
    const data = useMemo(() => computeDashboard(db), [version]); // eslint-disable-line react-hooks/exhaustive-deps
    const className = (id: string) => db.classes.find(c => c.id === id)?.name || id;
    const studentName = (id: string) => db.students.find(s => s.id === id)?.name || id;
    return { data, className, studentName };
}
