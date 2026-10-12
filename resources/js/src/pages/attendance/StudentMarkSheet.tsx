import type { ReactNode } from "react";
import Icon from "../../components/Icon";
import type { Student } from "../../lib/schoolData";
import { STUDENT_STATUSES, StudentMarks } from "./helpers";

type Props = {
    title: ReactNode;
    roster: Student[];
    rollNumbers: Record<string, string>;
    marks: StudentMarks;
    setMarks: (marks: StudentMarks) => void;
    recorded: number;
    saving: boolean;
    onSave: () => void;
};

/** Marking sheet of a class for one date: a status radio per student and an optional remark. */
export default function StudentMarkSheet({ title, roster, rollNumbers, marks, setMarks, recorded, saving, onSave }: Props) {
    const markAllPresent = () => setMarks(Object.fromEntries(roster.map(s => [s.id, { status: "Present", remark: marks[s.id]?.remark || "" }])));
    const markAllAbsent = () => setMarks(Object.fromEntries(roster.map(s => [s.id, { status: "Absent", remark: marks[s.id]?.remark || "" }])));
    const clear = () => setMarks(Object.fromEntries(roster.map(s => [s.id, { status: "Present", remark: "" }])));

    return <section className="panel template-datatable">
        <div className="panel-heading">
            <div>
                <h2>{title}</h2>
                <p>Select a status for each student, then save.</p>
            </div>
            <div className="table-tools">
                <button className="btn btn-light compact" onClick={markAllPresent}>Mark All Present</button>
                <button className="btn btn-light compact" onClick={markAllAbsent}>Mark All Absent</button>
                <button className="btn btn-light compact" onClick={clear}>Clear</button>
            </div>
        </div>
        <div className="table-wrap dt-scroll" style={{ maxHeight: 560 }}>
            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Roll No</th>
                        <th>Student</th>
                        {STUDENT_STATUSES.map(s => <th key={s} className="align-center">{s}</th>)}
                        <th>Remark</th>
                    </tr>
                </thead>
                <tbody>
                    {roster.map((s, i) => <tr key={s.id}>
                        <td>{i + 1}</td>
                        <td><b>{rollNumbers[s.id] || "—"}</b></td>
                        <td><b className="text-title">{s.name}</b></td>
                        {STUDENT_STATUSES.map(status => <td key={status} className="align-center">
                            <input
                                className={`attendance-radio ${status.toLowerCase()}`}
                                type="radio"
                                name={s.id}
                                checked={marks[s.id]?.status === status}
                                onChange={() => setMarks({ ...marks, [s.id]: { status, remark: marks[s.id]?.remark || "" } })}
                                aria-label={`${s.name} ${status}`}/>
                        </td>)}
                        <td>
                            <input
                                className="table-input"
                                value={marks[s.id]?.remark || ""}
                                onChange={e => setMarks({ ...marks, [s.id]: { status: marks[s.id]?.status || "Present", remark: e.target.value } })}
                                placeholder="Optional"/>
                        </td>
                    </tr>)}
                    {!roster.length && <tr><td colSpan={8} className="dt-empty"><b>No actively enrolled students in this class and academic year.</b></td></tr>}
                </tbody>
            </table>
        </div>
        <div className="attendance-submit">
            <span className="muted">
                {recorded ? `Attendance already recorded for ${recorded} students — saving updates it.` : "Not yet recorded for this date."}
            </span>
            <button className="btn btn-primary" onClick={onSave} disabled={saving || !roster.length}>
                <Icon name="check" size={15}/> Save Attendance
            </button>
        </div>
    </section>;
}
