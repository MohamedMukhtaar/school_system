import { StudentResult, computeResults, ordinal, pct } from "../../../lib/analytics";
import { ReportDef } from "../types";

/** Exams & Results: rankings, subject toppers and results sheet reports. */
export const EXAM_RANKINGS_REPORTS: ReportDef[] = [
    {
        slug: "exam-rankings",
        title: "Exam Rankings",
        category: "Exams & Results",
        icon: "award",
        description: "Top or last students of the school, of one class, or of every class.",
        filters: ["exam", "scope", "class", "rank", "limit", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const pool = ctx.students.filter(s => s.status === "Active" && (!f.gender || s.gender === f.gender));
            const school = computeResults(exam, pool, ctx.results, ctx.grades);
            const schoolPos = new Map(school.map(r => [r.id, r.position]));
            const limit = f.limit === "All" ? Infinity : Number(f.limit || 10);
            const bottom = f.rank === "Bottom";
            const pick = <T,>(list: T[]) => (bottom ? [...list].reverse() : list).slice(0, limit);
            const rankClass = (classId: string) =>
                computeResults(
                    exam,
                    pool.filter(s => s.classId === classId),
                    ctx.results,
                    ctx.grades,
                );
            const shape = (r: StudentResult, classPos: number) => ({
                id: r.id,
                classPosition: classPos,
                schoolPosition: schoolPos.get(r.id) || 0,
                name: r.student.name,
                className: ctx.className(r.student.classId),
                gender: r.student.gender,
                total: r.total,
                average: r.average,
                grade: r.grade.id,
                result: r.passed ? "Pass" : "Fail",
            });
            const perClass = (classId: string) => {
                const list = rankClass(classId);
                return pick(list).map(r => shape(r, r.position));
            };
            const rows = f.class
                ? perClass(f.class)
                : f.scope === "Each class"
                  ? ctx.classes.flatMap(c => perClass(c.id))
                  : pick(school).map(r =>
                        shape(r, rankClass(r.student.classId).find(x => x.id === r.id)?.position || 0),
                    );
            const scope = f.class ? ctx.className(f.class) : f.scope === "Each class" ? "each class" : "the school";
            return {
                kpis: [
                    {
                        label: "List",
                        value: `${bottom ? "Last" : "Top"} ${f.limit === "All" ? "all" : limit} of ${scope}`,
                    },
                    { label: "Students Shown", value: rows.length },
                    {
                        label: "Highest Average",
                        value: rows.length ? pct(Math.max(...rows.map(r => r.average))) : "—",
                        tone: "green",
                    },
                    {
                        label: "Lowest Average",
                        value: rows.length ? pct(Math.min(...rows.map(r => r.average))) : "—",
                        tone: "violet",
                    },
                ],
                charts: [],
                columns: [
                    { key: "classPosition", header: "Class Rank", render: (r: any) => ordinal(r.classPosition) },
                    { key: "schoolPosition", header: "School Rank", render: (r: any) => ordinal(r.schoolPosition) },
                    { key: "id", header: "Admission No" },
                    { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> },
                    { key: "className", header: "Class" },
                    { key: "gender", header: "Gender" },
                    { key: "total", header: "Total", align: "right" },
                    {
                        key: "average",
                        header: "Average",
                        value: (r: any) => Number(r.average.toFixed(1)),
                        render: (r: any) => pct(r.average),
                    },
                    { key: "grade", header: "Grade" },
                    { key: "result", header: "Result" },
                ],
                rows,
            };
        },
    },
    {
        slug: "subject-toppers",
        title: "Subject Toppers",
        category: "Exams & Results",
        icon: "book",
        description: "Highest (or lowest) scoring students in every subject.",
        filters: ["exam", "class", "rank", "limit"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const limit = f.limit === "All" ? Infinity : Number(f.limit || 3);
            const ids = new Set(
                ctx.students.filter(s => s.status === "Active" && (!f.class || s.classId === f.class)).map(s => s.id),
            );
            const rows = ctx.subjects.flatMap(subject => {
                const marks = ctx.results
                    .filter(r => exam && r.examId === exam.id && r.subject === subject && ids.has(r.studentId))
                    .sort((a, b) => (f.rank === "Bottom" ? a.marks - b.marks : b.marks - a.marks))
                    .slice(0, limit);
                return marks.map((r, i) => {
                    const s = ctx.students.find(x => x.id === r.studentId);
                    return {
                        id: `${subject}-${r.studentId}`,
                        subject,
                        place: i + 1,
                        student: s?.name || r.studentId,
                        className: ctx.className(s?.classId || ""),
                        marks: r.marks,
                        outOf: exam?.maxMarks || 100,
                    };
                });
            });
            return {
                kpis: [
                    { label: "Subjects", value: ctx.subjects.length },
                    { label: "Exam", value: exam?.name || "—" },
                ],
                charts: [],
                columns: [
                    { key: "subject", header: "Subject", render: (r: any) => <b>{r.subject}</b> },
                    { key: "place", header: "Place", render: (r: any) => ordinal(r.place) },
                    { key: "student", header: "Student" },
                    { key: "className", header: "Class" },
                    { key: "marks", header: "Marks", align: "right" },
                    { key: "outOf", header: "Out Of", align: "right" },
                ],
                rows,
            };
        },
    },
    {
        slug: "results-sheet",
        title: "Exam Results Sheet",
        category: "Exams & Results",
        icon: "file",
        description: "Every student's marks per subject with total, average, grade and class rank.",
        filters: ["exam", "class", "gender"],
        build: (ctx, f) => {
            const exam = ctx.exams.find(e => e.id === f.exam) || ctx.exams[0];
            const classes = f.class ? ctx.classes.filter(c => c.id === f.class) : ctx.classes;
            const rows = classes.flatMap(c =>
                computeResults(
                    exam,
                    ctx.students.filter(
                        s => s.status === "Active" && s.classId === c.id && (!f.gender || s.gender === f.gender),
                    ),
                    ctx.results,
                    ctx.grades,
                ).map(r => ({
                    id: r.id,
                    className: c.name,
                    position: r.position,
                    name: r.student.name,
                    ...Object.fromEntries(ctx.subjects.map(sub => [`m_${sub}`, r.marks[sub] ?? ""])),
                    total: r.total,
                    average: r.average,
                    grade: r.grade.id,
                    result: r.passed ? "Pass" : "Fail",
                })),
            );
            return {
                kpis: [
                    { label: "Students", value: rows.length },
                    { label: "Passed", value: rows.filter(r => r.result === "Pass").length, tone: "green" },
                    { label: "Failed", value: rows.filter(r => r.result === "Fail").length, tone: "violet" },
                ],
                charts: [],
                columns: [
                    { key: "className", header: "Class" },
                    { key: "position", header: "Rank", render: (r: any) => ordinal(r.position) },
                    { key: "name", header: "Student", render: (r: any) => <b>{r.name}</b> },
                    ...ctx.subjects.map(sub => ({ key: `m_${sub}`, header: sub, align: "right" as const })),
                    { key: "total", header: "Total", align: "right" },
                    {
                        key: "average",
                        header: "Average",
                        value: (r: any) => Number(r.average.toFixed(1)),
                        render: (r: any) => pct(r.average),
                    },
                    { key: "grade", header: "Grade" },
                    { key: "result", header: "Result" },
                ],
                rows,
            };
        },
    },
];
