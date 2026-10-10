import { computeResults, ordinal, pct, subjectStats } from "../../../lib/analytics";
import { gradeFor } from "../../../lib/schoolData";
import { ReportDef } from "../types";
import { filterClasses, filterStudents } from "../shared";

/** Exams & Results: class, subject and merit analysis reports. */
export const EXAM_ANALYSIS_REPORTS: ReportDef[] = [
    {
        slug: "class-performance",
        title: "Class Performance",
        category: "Exams & Results",
        icon: "award",
        description: "Average score, pass rate and top student for every class in an exam.",
        filters: ["exam", "level"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const rows = filterClasses(ctx, f)
                .map(c => {
                    const res = computeResults(
                        exam,
                        ctx.students.filter(s => s.classId === c.id && s.status === "Active"),
                        ctx.results,
                        ctx.grades,
                    );
                    const avg = res.reduce((a, r) => a + r.average, 0) / Math.max(1, res.length);
                    return {
                        id: c.id,
                        name: c.name,
                        students: res.length,
                        average: avg,
                        grade: res.length ? gradeFor(avg, ctx.grades).id : "—",
                        passRate: (res.filter(r => r.passed).length / Math.max(1, res.length)) * 100,
                        top: res[0]?.student.name || "—",
                        topAvg: res[0]?.average || 0,
                        teachers: [...new Set(ctx.timetable.filter(s => s.classId === c.id).map(s => ctx.teacherName(s.teacherId)))].join(", "),
                    };
                })
                .filter(r => r.students);
            const all =
                rows.reduce((a, r) => a + r.average * r.students, 0) /
                Math.max(
                    1,
                    rows.reduce((a, r) => a + r.students, 0),
                );
            const best = [...rows].sort((a, b) => b.average - a.average)[0];
            return {
                kpis: [
                    { label: "Classes Assessed", value: rows.length, hint: exam?.name },
                    { label: "School Average", value: pct(all), tone: "blue" },
                    {
                        label: "Best Class",
                        value: best?.name || "—",
                        hint: best ? pct(best.average) : "",
                        tone: "green",
                    },
                    {
                        label: "Overall Pass Rate",
                        value: pct(
                            rows.reduce((a, r) => a + r.passRate * r.students, 0) /
                                Math.max(
                                    1,
                                    rows.reduce((a, r) => a + r.students, 0),
                                ),
                            0,
                        ),
                        tone: "violet",
                    },
                ],
                charts: [
                    {
                        title: "Average Score by Class",
                        kind: "bar",
                        items: rows.map(r => ({
                            label: r.name,
                            value: r.average,
                            tone: r.average < 50 ? "bad" : r.average < 65 ? "warn" : "good",
                        })),
                        max: 100,
                        suffix: "%",
                        decimals: 1,
                    },
                    {
                        title: "Pass Rate by Class",
                        kind: "bar",
                        items: rows.map(r => ({
                            label: r.name,
                            value: r.passRate,
                            tone: r.passRate < 60 ? "bad" : "good",
                        })),
                        max: 100,
                        suffix: "%",
                    },
                ],
                columns: [
                    { key: "name", header: "Class", render: (r: any) => <b>{r.name}</b> },
                    { key: "teachers", header: "Subject Teachers" },
                    { key: "students", header: "Students", align: "center" },
                    {
                        key: "average",
                        header: "Average",
                        value: (r: any) => Number(r.average.toFixed(1)),
                        render: (r: any) => pct(r.average),
                    },
                    { key: "grade", header: "Grade", align: "center" },
                    {
                        key: "passRate",
                        header: "Pass Rate",
                        value: (r: any) => Number(r.passRate.toFixed(0)),
                        render: (r: any) => pct(r.passRate, 0),
                    },
                    { key: "top", header: "Top Student" },
                    {
                        key: "topAvg",
                        header: "Top Average",
                        value: (r: any) => Number(r.topAvg.toFixed(1)),
                        render: (r: any) => pct(r.topAvg),
                    },
                ],
                rows,
                sort: { key: "average", dir: "desc" },
            };
        },
    },
    {
        slug: "subject-performance",
        title: "Subject Performance",
        category: "Exams & Results",
        icon: "book",
        description: "Average, highest, lowest and pass rate per subject.",
        filters: ["exam", "class", "level", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const ids = new Set(filterStudents(ctx, f).map(s => s.id));
            const rows = subjectStats(exam, ctx.results, ctx.subjects, ids)
                .filter(s => s.entries)
                .map(s => ({
                    id: s.subject,
                    ...s,
                    teacher: ctx.teachers
                        .filter(t => t.subject === s.subject)
                        .map(t => t.name)
                        .join(", "),
                }));
            const best = [...rows].sort((a, b) => b.average - a.average)[0],
                worst = [...rows].sort((a, b) => a.average - b.average)[0];
            return {
                kpis: [
                    { label: "Subjects", value: rows.length, hint: exam?.name },
                    {
                        label: "Strongest Subject",
                        value: best?.subject || "—",
                        hint: best ? pct(best.average) : "",
                        tone: "green",
                    },
                    {
                        label: "Weakest Subject",
                        value: worst?.subject || "—",
                        hint: worst ? pct(worst.average) : "",
                        tone: "violet",
                    },
                    { label: "Marks Recorded", value: rows.reduce((a, r) => a + r.entries, 0), tone: "blue" },
                ],
                charts: [
                    {
                        title: "Average by Subject",
                        kind: "bar",
                        items: rows.map(r => ({
                            label: r.subject,
                            value: r.average,
                            tone: r.average < 50 ? "bad" : r.average < 65 ? "warn" : "good",
                        })),
                        max: 100,
                        suffix: "%",
                        decimals: 1,
                    },
                    {
                        title: "Pass Rate by Subject",
                        kind: "bar",
                        items: rows.map(r => ({ label: r.subject, value: r.passRate })),
                        max: 100,
                        suffix: "%",
                    },
                ],
                columns: [
                    { key: "subject", header: "Subject", render: (r: any) => <b>{r.subject}</b> },
                    { key: "teacher", header: "Teachers" },
                    { key: "entries", header: "Entries", align: "center" },
                    {
                        key: "average",
                        header: "Average",
                        value: (r: any) => Number(r.average.toFixed(1)),
                        render: (r: any) => pct(r.average),
                    },
                    { key: "highest", header: "Highest", align: "center" },
                    { key: "lowest", header: "Lowest", align: "center" },
                    {
                        key: "passRate",
                        header: "Pass Rate",
                        value: (r: any) => Number(r.passRate.toFixed(0)),
                        render: (r: any) => pct(r.passRate, 0),
                    },
                ],
                rows,
                sort: { key: "average", dir: "desc" },
            };
        },
    },
    {
        slug: "merit-list",
        title: "Merit List",
        category: "Exams & Results",
        icon: "award",
        description: "School-wide ranking of the highest-performing students.",
        filters: ["exam", "class", "level", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const rows = computeResults(exam, filterStudents(ctx, f, true), ctx.results, ctx.grades).map(r => ({
                ...r,
                className: ctx.className(r.student.classId),
            }));
            return {
                kpis: [
                    { label: "Ranked Students", value: rows.length, hint: exam?.name },
                    {
                        label: "First Place",
                        value: rows[0]?.student.name || "—",
                        hint: rows[0] ? pct(rows[0].average) : "",
                        tone: "green",
                    },
                    {
                        label: "A / A+ Grades",
                        value: rows.filter(r => r.grade.id.startsWith("A")).length,
                        tone: "blue",
                    },
                    {
                        label: "Average of Top 10",
                        value: pct(
                            rows.slice(0, 10).reduce((a, r) => a + r.average, 0) /
                                Math.max(1, Math.min(10, rows.length)),
                        ),
                        tone: "violet",
                    },
                ],
                charts: [
                    {
                        title: "Top 10 Students",
                        kind: "bar",
                        items: rows.slice(0, 10).map(r => ({ label: r.student.name, value: r.average })),
                        max: 100,
                        suffix: "%",
                        decimals: 1,
                    },
                ],
                columns: [
                    {
                        key: "position",
                        header: "Rank",
                        value: (r: any) => r.position,
                        render: (r: any) => (
                            <span className={`position-badge p${Math.min(r.position, 4)}`}>{ordinal(r.position)}</span>
                        ),
                    },
                    { key: "id", header: "Admission No" },
                    {
                        key: "name",
                        header: "Student",
                        value: (r: any) => r.student.name,
                        render: (r: any) => <b>{r.student.name}</b>,
                    },
                    { key: "className", header: "Class" },
                    { key: "gender", header: "Gender", value: (r: any) => r.student.gender },
                    { key: "total", header: "Total", align: "center" },
                    {
                        key: "average",
                        header: "Average",
                        value: (r: any) => Number(r.average.toFixed(1)),
                        render: (r: any) => pct(r.average),
                    },
                    { key: "grade", header: "Grade", value: (r: any) => r.grade.id },
                ],
                rows,
                sort: { key: "position", dir: "asc" },
            };
        },
    },
];
