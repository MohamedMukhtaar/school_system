/* Result Sheet tab: ranked class results for one exam, with grade and subject charts. */
import { MutableRefObject } from "react";
import Icon from "../../components/Icon";
import DataTable, { Column } from "../../components/DataTable";
import { BarList, ColumnChart } from "../../components/Charts";
import { ordinal, pct, StudentResult, subjectStats } from "../../lib/analytics";
import type { Exam, GradeBand } from "../../lib/schoolData";
import { gradeClass } from "./shared";

export const sheetColumns = (subjects: string[], exam?: Exam): Column<StudentResult>[] => [
    { key: "position", header: "Pos.", value: r => r.position, render: r => <span className={`position-badge p${Math.min(r.position, 4)}`}>{ordinal(r.position)}</span> },
    { key: "id", header: "Admission No", render: r => <b className="record-id">{r.id}</b> },
    { key: "name", header: "Student", value: r => r.student.name, render: r => <b className="text-title">{r.student.name}</b> },
    ...subjects.map(subj => ({
        key: `s-${subj}`, header: subj, align: "center" as const, value: (r: StudentResult) => r.marks[subj] ?? "",
        render: (r: StudentResult) => r.marks[subj] === undefined
            ? <em className="muted">—</em>
            : <span className={r.marks[subj]! < (exam?.passMarks || 50) ? "mark-fail" : ""}>{r.marks[subj]}</span>,
    })),
    { key: "total", header: "Total", align: "center", render: r => <b>{r.total}</b> },
    { key: "average", header: "Average", value: r => Number(r.average.toFixed(1)), render: r => pct(r.average) },
    { key: "grade", header: "Grade", value: r => r.grade.id, render: r => <span className={gradeClass(r.grade.id)}>{r.grade.id}</span> },
    { key: "result", header: "Result", value: r => r.passed ? "Pass" : "Fail", render: r => <span className={`status-pill ${r.passed ? "" : "overdue"}`}><i/> {r.passed ? "Pass" : "Fail"}</span> },
];

type Props = {
    sheet: StudentResult[]; columns: Column<StudentResult>[]; stats: ReturnType<typeof subjectStats>; grades: GradeBand[];
    title: string; subtitle: string; viewRef: MutableRefObject<StudentResult[]>; onSlip: (studentId: string) => void;
};

export default function ResultSheet({ sheet, columns, stats, grades, title, subtitle, viewRef, onSlip }: Props) {
    const gradeCounts = grades.map(g => ({ label: g.id, value: sheet.filter(r => r.grade.id === g.id).length, tone: g.id === "F" ? "bad" as const : undefined }));
    const averages = stats.filter(s => s.entries).map(s => ({ label: s.subject, value: s.average, tone: s.average < 50 ? "bad" as const : s.average < 65 ? "warn" as const : "good" as const }));
    return <>
        <div className="report-charts">
            <section className="panel"><div className="panel-heading"><div><h2>Grade Distribution</h2><p>Students per grade band</p></div></div><ColumnChart items={gradeCounts}/></section>
            <section className="panel"><div className="panel-heading"><div><h2>Subject Averages</h2><p>{subtitle}</p></div></div><BarList items={averages} max={100} suffix="%" decimals={1}/></section>
        </div>
        <DataTable rows={sheet} columns={columns} viewRef={viewRef} title={title} selectable={false} initialSort={{ key: "position", dir: "asc" }}
            emptyText="No results recorded for this exam and class."
            actions={r => <button title="Result slip" onClick={() => onSlip(r.id)}><Icon name="file" size={15}/></button>}/>
    </>;
}
