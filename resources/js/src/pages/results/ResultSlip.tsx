/* Result Slip tab: one student's marks for one exam (printable). Term report cards are on the Report Cards page. */
import { toast } from "sonner";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import Avatar from "../../components/Avatar";
import { autoComment, ordinal, pct, StudentResult, subjectStats } from "../../lib/analytics";
import { printHeader, printHtml } from "../../lib/spreadsheet";
import { ACADEMIC_YEAR, Exam, GradeBand, gradeFor, SchoolClass, studentMetrics } from "../../lib/schoolData";
import { PATHS } from "../../lib/entities";
import { escapeHtml, gradeClass } from "./shared";

type Props = {
    exam?: Exam; cls?: SchoolClass; subjects: string[]; grades: GradeBand[]; sheet: StudentResult[]; student?: StudentResult;
    stats: ReturnType<typeof subjectStats>; teacherOf: (subject: string) => string;
};

const teacherComment = (r: StudentResult) => autoComment(r.average);
const principalComment = (r: StudentResult) => r.passed ? "Promoted on merit. Well done." : "Requires improvement before the next term.";

export default function ResultSlip({ exam, cls, subjects, grades, sheet, student, stats, teacherOf }: Props) {
    const max = exam?.maxMarks || 100;
    const markGrade = (mark?: number) => mark === undefined ? null : gradeFor(mark / max * 100, grades);
    const classAverage = (subject: string) => stats.find(s => s.subject === subject)?.average || 0;

    const slipHtml = (r: StudentResult) => {
        const m = studentMetrics(r.student);
        const rows = subjects.map(subj => {
            const mark = r.marks[subj], g = markGrade(mark);
            return `<tr><td>${subj}</td><td>${max}</td><td><b>${mark ?? "—"}</b></td><td>${classAverage(subj).toFixed(1)}%</td><td>${g?.id ?? "—"}</td><td>${g?.remark ?? ""}</td></tr>`;
        }).join("");
        return `${printHeader("Exam Result Slip", `${exam?.name} · ${exam?.termName || ""} · Academic Year ${ACADEMIC_YEAR}`)}
            <div class="kpis"><div><small>Student</small><b>${escapeHtml(r.student.name)}</b></div><div><small>Admission No</small><b>${r.id}</b></div><div><small>Class</small><b>${escapeHtml(cls?.name)}</b></div><div><small>Result</small><b>${r.passed ? "PASS" : "FAIL"}</b></div></div>
            <table><thead><tr><th>Subject</th><th>Max</th><th>Marks</th><th>Class Avg</th><th>Grade</th><th>Remark</th></tr></thead><tbody>${rows}</tbody></table>
            <div class="kpis"><div><small>Total</small><b>${r.total} / ${r.count * max}</b></div><div><small>Average</small><b>${pct(r.average)}</b></div><div><small>Grade</small><b>${r.grade.id}</b></div><div><small>Position</small><b>${ordinal(r.position)} of ${sheet.length}</b></div><div><small>Attendance</small><b>${pct(m.rate)}</b></div></div>
            <table><tr><th style="width:170px">Class Teacher Comment</th><td>${teacherComment(r)}</td></tr><tr><th>Principal Comment</th><td>${principalComment(r)}</td></tr><tr><th>Signatures</th><td style="height:50px">Class Teacher: ____________________ &nbsp;&nbsp; Principal: ____________________ &nbsp;&nbsp; Parent: ____________________</td></tr></table>`;
    };
    const printSlips = (items: StudentResult[]) => {
        if (!items.length) { toast.error("No results to print for this selection."); return; }
        printHtml(`Result Slips ${cls?.name}`, items.map((r, i) => `<section class="${i < items.length - 1 ? "page-break" : ""}">${slipHtml(r)}</section>`).join(""));
    };

    if (!student) return <section className="panel report-placeholder"><div><Icon name="file" size={28}/><h2>No results yet</h2><p>Enter or import marks for {cls?.name} in {exam?.name} to see result slips.</p></div></section>;

    return <>
        <div className="card-actions no-print">
            <button className="btn btn-light" onClick={() => printSlips([student])}><Icon name="printer" size={15}/> Print / PDF This Slip</button>
            <button className="btn btn-secondary" onClick={() => printSlips(sheet)}><Icon name="printer" size={15}/> Print All {sheet.length} Slips</button>
            <Link className="btn btn-light" to={PATHS.reportCards}><Icon name="award" size={15}/> Term Report Cards</Link>
        </div>
        <section className="panel report-card">
            <div className="report-student">
                <div className="userimgname"><Avatar name={student.student.name} photo={student.student.photo} size="xl"/><div><h2>{student.student.name}</h2><p>{student.id} · {cls?.name} · {exam?.name} · {ACADEMIC_YEAR}</p></div></div>
                <span className={student.passed ? "" : "fail"}>{student.passed ? "PASS" : "FAIL"}</span>
            </div>
            <div className="table-wrap"><table>
                <thead><tr><th>Subject</th><th>Teacher</th><th>Maximum</th><th>Marks</th><th>Class Avg</th><th>Grade</th><th>Remark</th></tr></thead>
                <tbody>{subjects.map(subj => {
                    const mark = student.marks[subj], g = markGrade(mark);
                    return <tr key={subj}>
                        <td><b>{subj}</b></td><td>{teacherOf(subj)}</td><td>{max}</td>
                        <td className={mark !== undefined && mark < (exam?.passMarks || 50) ? "mark-fail" : ""}>{mark ?? "—"}</td>
                        <td>{pct(classAverage(subj))}</td>
                        <td>{g ? <span className={gradeClass(g.id)}>{g.id}</span> : "—"}</td><td>{g?.remark || "—"}</td>
                    </tr>;
                })}</tbody>
            </table></div>
            <div className="report-summary">
                <span><small>Total</small><b>{student.total} / {student.count * max}</b></span>
                <span><small>Average</small><b>{pct(student.average)}</b></span>
                <span><small>Grade</small><b>{student.grade.id} · {student.grade.remark}</b></span>
                <span><small>Position</small><b>{ordinal(student.position)} of {sheet.length}</b></span>
                <span><small>Attendance</small><b>{pct(studentMetrics(student.student).rate)}</b></span>
            </div>
            <div className="report-comments"><p><b>Class Teacher Comment</b>{teacherComment(student)}</p><p><b>Principal Comment</b>{principalComment(student)}</p></div>
        </section>
    </>;
}
