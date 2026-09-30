import { Exam, gradeFor, GradeBand, Result, Student, SUBJECTS } from "./schoolData";

export type StudentResult = {
    id: string;
    student: Student;
    marks: Record<string, number | undefined>;
    total: number;
    count: number;
    average: number;
    grade: GradeBand;
    failedSubjects: number;
    passed: boolean;
    position: number;
};

/** Per-student totals, averages and competition ranking ("1, 2, 2, 4") for one exam. */
export const computeResults = (exam: Exam | undefined, students: Student[], results: Result[], grades: GradeBand[]): StudentResult[] => {
    if (!exam) return [];
    const byStudent = new Map<string, Record<string, number>>();
    results.forEach(r => {
        if (r.examId !== exam.id) return;
        const marks = byStudent.get(r.studentId) || {};
        marks[r.subject] = r.marks;
        byStudent.set(r.studentId, marks);
    });
    const rows = students.filter(s => byStudent.has(s.id)).map(student => {
        const marks = byStudent.get(student.id)!;
        const values = Object.values(marks);
        const total = values.reduce((a, b) => a + b, 0);
        const average = total / Math.max(1, values.length) / exam.maxMarks * 100;
        const failedSubjects = values.filter(v => v < exam.passMarks).length;
        return { id: student.id, student, marks, total, count: values.length, average, grade: gradeFor(average, grades), failedSubjects, passed: average >= exam.passMarks / exam.maxMarks * 100 && failedSubjects <= 2, position: 0 };
    });
    const sorted = [...rows].sort((a, b) => b.average - a.average);
    sorted.forEach((row, i) => { row.position = i > 0 && Math.abs(sorted[i - 1].average - row.average) < 0.0001 ? sorted[i - 1].position : i + 1; });
    return sorted;
};

export const subjectStats = (exam: Exam | undefined, results: Result[], subjects: string[] = SUBJECTS, studentIds?: Set<string>) => subjects.map(subject => {
    const marks = results.filter(r => exam && r.examId === exam.id && r.subject === subject && (!studentIds || studentIds.has(r.studentId))).map(r => r.marks);
    const max = exam?.maxMarks || 100;
    return {
        subject,
        entries: marks.length,
        average: marks.length ? marks.reduce((a, b) => a + b, 0) / marks.length / max * 100 : 0,
        highest: marks.length ? Math.max(...marks) : 0,
        lowest: marks.length ? Math.min(...marks) : 0,
        passRate: marks.length ? marks.filter(m => m >= (exam?.passMarks || 50)).length / marks.length * 100 : 0,
    };
});

export const ordinal = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

export const autoComment = (average: number) =>
    average >= 90 ? "Outstanding performance. Keep up the excellent work."
        : average >= 80 ? "Very good results. Consistent effort across subjects."
            : average >= 70 ? "Good progress. Focus on weaker subjects to improve further."
                : average >= 60 ? "Satisfactory work. More practice and revision are needed."
                    : average >= 50 ? "Passed, but needs closer support and regular study."
                        : "Below the pass mark. A support plan with parents is recommended.";

export const pct = (value: number, digits = 1) => `${value.toFixed(digits)}%`;
export const money = (value: number) => `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
