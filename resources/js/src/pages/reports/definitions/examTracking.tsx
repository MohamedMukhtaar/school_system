import { computeResults, pct } from "../../../lib/analytics";
import { studentMetrics } from "../../../lib/schoolData";
import { ReportDef } from "../types";
import { statusPill, filterClasses, filterStudents } from "../shared";

/** Exams & Results: at-risk students, grade distribution and marking progress reports. */
export const EXAM_TRACKING_REPORTS: ReportDef[] = [
    {
        slug: "at-risk",
        title: "Students At Risk",
        category: "Exams & Results",
        icon: "alert",
        description: "Students below the pass mark or failing several subjects, for intervention.",
        filters: ["exam", "class", "level", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const rows = computeResults(exam, filterStudents(ctx, f, true), ctx.results, ctx.grades)
                .filter(r => !r.passed || r.failedSubjects >= 2 || r.average < 55)
                .map(r => {
                    const weak = ctx.subjects.filter(s => (r.marks[s] ?? 100) < (exam?.passMarks || 50));
                    const attendance = studentMetrics(r.student).rate;
                    return {
                        ...r,
                        className: ctx.className(r.student.classId),
                        weak: weak.join(", ") || "—",
                        attendance,
                        risk:
                            !r.passed && attendance < 85
                                ? "High"
                                : !r.passed || r.failedSubjects >= 3
                                  ? "Medium"
                                  : "Watch",
                    };
                });
            return {
                kpis: [
                    { label: "Students At Risk", value: rows.length, hint: exam?.name },
                    {
                        label: "High Risk",
                        value: rows.filter(r => r.risk === "High").length,
                        hint: "Failing and low attendance",
                        tone: "violet",
                    },
                    { label: "Failed Overall", value: rows.filter(r => !r.passed).length, tone: "blue" },
                    {
                        label: "Also Chronically Absent",
                        value: rows.filter(r => r.attendance < 85).length,
                        tone: "green",
                    },
                ],
                charts: [
                    {
                        title: "At-Risk Students by Class",
                        kind: "bar",
                        items: ctx.classes
                            .map(c => ({
                                label: c.name,
                                value: rows.filter(r => r.student.classId === c.id).length,
                                tone: "bad" as const,
                            }))
                            .filter(i => i.value),
                    },
                ],
                columns: [
                    { key: "id", header: "Admission No" },
                    {
                        key: "name",
                        header: "Student",
                        value: (r: any) => r.student.name,
                        render: (r: any) => <b>{r.student.name}</b>,
                    },
                    { key: "className", header: "Class" },
                    {
                        key: "average",
                        header: "Average",
                        value: (r: any) => Number(r.average.toFixed(1)),
                        render: (r: any) => pct(r.average),
                    },
                    { key: "failedSubjects", header: "Failed Subjects", align: "center" },
                    { key: "weak", header: "Weak Subjects" },
                    {
                        key: "attendance",
                        header: "Attendance",
                        value: (r: any) => Number(r.attendance.toFixed(1)),
                        render: (r: any) => pct(r.attendance),
                    },
                    {
                        key: "risk",
                        header: "Risk",
                        render: (r: any) => statusPill(r.risk, r.risk === "High", r.risk !== "High"),
                    },
                    { key: "guardian", header: "Guardian Phone", value: (r: any) => r.student.phone },
                ],
                rows,
                sort: { key: "average", dir: "asc" },
            };
        },
    },
    {
        slug: "grade-distribution",
        title: "Grade Distribution",
        category: "Exams & Results",
        icon: "chart",
        description: "Number of students in each grade band, per class.",
        filters: ["exam", "level"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const all = computeResults(
                exam,
                ctx.students.filter(s => s.status === "Active"),
                ctx.results,
                ctx.grades,
            );
            const rows = filterClasses(ctx, f)
                .map(c => {
                    const res = all.filter(r => r.student.classId === c.id);
                    return {
                        id: c.id,
                        name: c.name,
                        total: res.length,
                        ...Object.fromEntries(ctx.grades.map(g => [g.id, res.filter(r => r.grade.id === g.id).length])),
                    };
                })
                .filter(r => r.total);
            return {
                kpis: [
                    { label: "Students Graded", value: all.length, hint: exam?.name },
                    ...ctx.grades
                        .slice(0, 1)
                        .map(g => ({
                            label: `${g.id} Grades`,
                            value: all.filter(r => r.grade.id === g.id).length,
                            tone: "green",
                        })),
                    { label: "Passing Grades", value: all.filter(r => r.grade.id !== "F").length, tone: "blue" },
                    { label: "F Grades", value: all.filter(r => r.grade.id === "F").length, tone: "violet" },
                ],
                charts: [
                    {
                        title: "School-wide Grade Distribution",
                        kind: "column",
                        items: ctx.grades.map(g => ({
                            label: g.id,
                            value: all.filter(r => r.grade.id === g.id).length,
                            tone: g.id === "F" ? ("bad" as const) : undefined,
                        })),
                    },
                ],
                columns: [
                    { key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> },
                    ...ctx.grades.map(g => ({ key: g.id, header: g.id, align: "center" as const })),
                    { key: "total", header: "Total", align: "center" },
                ],
                rows,
            };
        },
    },
    {
        slug: "exam-progress",
        title: "Exam Progress",
        category: "Exams & Results",
        icon: "refresh",
        description: "Change in each student's average between two exams.",
        filters: ["class", "level", "gender"],
        build: (ctx, f) => {
            const [first, second] = ctx.exams.filter(e => ctx.results.some(r => r.examId === e.id));
            const list = filterStudents(ctx, f, true);
            const a = computeResults(first, list, ctx.results, ctx.grades),
                b = computeResults(second, list, ctx.results, ctx.grades);
            const rows = a
                .map(x => {
                    const y = b.find(r => r.id === x.id);
                    return y
                        ? {
                              id: x.id,
                              name: x.student.name,
                              className: ctx.className(x.student.classId),
                              before: x.average,
                              after: y.average,
                              change: y.average - x.average,
                          }
                        : null;
                })
                .filter(Boolean) as {
                id: string;
                name: string;
                className: string;
                before: number;
                after: number;
                change: number;
            }[];
            return {
                kpis: [
                    {
                        label: "Compared",
                        value: rows.length,
                        hint: first && second ? `${first.name} → ${second.name}` : "Needs two exams with results",
                    },
                    { label: "Improved", value: rows.filter(r => r.change > 0.5).length, tone: "green" },
                    { label: "Declined", value: rows.filter(r => r.change < -0.5).length, tone: "violet" },
                    {
                        label: "Average Change",
                        value: `${(rows.reduce((s, r) => s + r.change, 0) / Math.max(1, rows.length)).toFixed(1)} pts`,
                        tone: "blue",
                    },
                ],
                charts: [
                    {
                        title: "Most Improved",
                        kind: "bar",
                        items: [...rows]
                            .sort((x, y) => y.change - x.change)
                            .slice(0, 8)
                            .filter(r => r.change > 0)
                            .map(r => ({ label: r.name, value: r.change, tone: "good" as const })),
                        suffix: " pts",
                        decimals: 1,
                    },
                ],
                columns: [
                    { key: "id", header: "Admission No" },
                    { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> },
                    { key: "className", header: "Class" },
                    {
                        key: "before",
                        header: first?.name || "Exam 1",
                        value: (r: any) => Number(r.before.toFixed(1)),
                        render: (r: any) => pct(r.before),
                    },
                    {
                        key: "after",
                        header: second?.name || "Exam 2",
                        value: (r: any) => Number(r.after.toFixed(1)),
                        render: (r: any) => pct(r.after),
                    },
                    {
                        key: "change",
                        header: "Change",
                        value: (r: any) => Number(r.change.toFixed(1)),
                        render: (r: any) => (
                            <span className={r.change >= 0 ? "trend-up" : "trend-down"}>
                                {r.change >= 0 ? "▲" : "▼"} {Math.abs(r.change).toFixed(1)}
                            </span>
                        ),
                    },
                ],
                rows,
                sort: { key: "change", dir: "desc" },
            };
        },
    },
];
