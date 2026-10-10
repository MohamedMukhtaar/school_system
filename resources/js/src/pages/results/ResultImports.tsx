/* Import modals of the Exam Results page: all results (any exam / student / subject) or one subject's marks. */
import ImportModal, { ImportField } from "../../components/ImportModal";
import { collectionApi, Exam, Result, SchoolClass, Student } from "../../lib/schoolData";

type Props = {
    open: "results" | "marks" | null; onClose: () => void;
    exams: Exam[]; students: Student[]; results: Result[]; subjects: string[];
    exam?: Exam; cls?: SchoolClass; roster: Student[]; subject: string;
    onMarks: (rows: Result[]) => void;
};

export default function ResultImports({ open, onClose, exams, students, results, subjects, exam, cls, roster, subject, onMarks }: Props) {
    const resultsApi = collectionApi("results");
    const resultFields: ImportField[] = [
        { key: "examId", label: "Exam", required: true, hint: `Exam code or name, e.g. ${exams[0]?.id}` },
        { key: "studentId", label: "Admission No", required: true, aliases: ["student id", "admission number", "student"] },
        { key: "subject", label: "Subject", required: true, options: subjects },
        { key: "marks", label: "Marks", required: true, type: "number", min: 0, max: 100, aliases: ["score", "mark"] },
    ];
    const markFields: ImportField[] = [
        { key: "studentId", label: "Admission No", required: true, aliases: ["student id", "admission number"] },
        { key: "name", label: "Student Name", aliases: ["name", "student"] },
        { key: "marks", label: "Marks", required: true, type: "number", min: 0, max: exam?.maxMarks || 100, aliases: ["score", "mark"] },
    ];
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

    return <>
        <ImportModal<Result> open={open === "results"} onClose={onClose} title="Exam Results" fields={resultFields}
            existingIds={new Set(results.map(r => r.id))}
            build={v => {
                const e = exams.find(x => same(x.id, v.examId) || same(x.name, v.examId));
                const s = students.find(x => same(x.id, v.studentId));
                const errors = [!e && `Exam "${v.examId}" does not exist`, !s && `Student "${v.studentId}" does not exist`, e && Number(v.marks) > e.maxMarks && `Marks exceed the exam maximum of ${e.maxMarks}`].filter(Boolean) as string[];
                return errors.length || !e || !s ? { errors } : { errors: [], row: { id: `${e.id}|${s.id}|${v.subject}`, examId: e.id, studentId: s.id, subject: v.subject, marks: Number(v.marks) } };
            }}
            onImport={rows => resultsApi.upsertMany(rows)}
            sampleRows={[]}/>
        <ImportModal<Result> open={open === "marks"} onClose={onClose} title={`${subject} Marks`} fields={markFields}
            existingIds={new Set(results.filter(r => r.examId === exam?.id && r.subject === subject).map(r => r.id))}
            build={v => {
                const s = roster.find(x => same(x.id, v.studentId));
                return !s || !exam
                    ? { errors: [`${v.studentId} is not an active student in ${cls?.name}`] }
                    : { errors: [], row: { id: `${exam.id}|${s.id}|${subject}`, examId: exam.id, studentId: s.id, subject, marks: Number(v.marks) } };
            }}
            onImport={rows => { const out = resultsApi.upsertMany(rows); onMarks(rows); return out; }}
            sampleRows={roster.slice(0, 3).map(s => [s.id, s.name, ""])}/>
    </>;
}
