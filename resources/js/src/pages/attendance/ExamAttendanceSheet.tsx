import type { Student } from "../../lib/schoolData";
import { STUDENT_STATUSES, StudentMarks } from "./helpers";

type Props = { roster: Student[]; marks: StudentMarks; onChange: (marks: StudentMarks) => void };

/** Marking sheet of one exam paper: one row per student of the class. */
export default function ExamAttendanceSheet({ roster, marks, onChange }: Props) {
    const setStatus = (id: string, status: StudentMarks[string]["status"]) => onChange({ ...marks, [id]: { status, remark: marks[id]?.remark || "" } });
    const setRemark = (id: string, remark: string) => onChange({ ...marks, [id]: { status: marks[id]?.status || "Present", remark } });
    return <div className="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>#</th><th>Admission No</th><th>Student</th>
                    {STUDENT_STATUSES.map(status => <th key={status} className="align-center">{status}</th>)}
                    <th>Remark</th>
                </tr>
            </thead>
            <tbody>
                {roster.map((student, index) => <tr key={student.id}>
                    <td>{index + 1}</td>
                    <td><span className="record-id">{student.id}</span></td>
                    <td><b className="text-title">{student.name}</b></td>
                    {STUDENT_STATUSES.map(status => <td key={status} className="align-center">
                        <input className={`attendance-radio ${status.toLowerCase()}`} type="radio" name={`exam-${student.id}`}
                            checked={marks[student.id]?.status === status} onChange={() => setStatus(student.id, status)}/>
                    </td>)}
                    <td><input className="table-input" value={marks[student.id]?.remark || ""} onChange={e => setRemark(student.id, e.target.value)}/></td>
                </tr>)}
                {!roster.length && <tr><td colSpan={8} className="dt-empty"><b>No students for this exam paper.</b></td></tr>}
            </tbody>
        </table>
    </div>;
}
