import { useMemo, useState } from "react";
import PageHead from "../../components/PageHead";
import StatusBadge from "../../components/StatusBadge";
import { useTeacherContext } from "./useTeacherContext";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";

export default function TeacherClasses() {
    const { teacher, assignments, classes, db } = useTeacherContext();
    const [assignmentId, setAssignmentId] = useState("");
    const assignment = assignments.find(item => item.id === assignmentId) || assignments[0];
    const cls = classes.find(item => item.id === assignment?.classId);
    const roster = useMemo(() => db.students.filter(student => student.classId === cls?.id && student.status === "Active").sort((a, b) => a.name.localeCompare(b.name)), [db.students, cls?.id]);
    const enrollmentByStudent = useMemo(() => new Map(db.enrollments
        .filter(item => item.classId === cls?.id && item.academicYear === assignment?.academicYear)
        .map(item => [String(item.studentId), item])), [db.enrollments, cls?.id, assignment?.academicYear]);
    const exportRoster = (format: ExportFormat) => exportSheet(format, `${cls?.name || "Class"} Student List`, {
        headers: ["Roll No", "Admission No", "Student", "Level", "Academic Year"],
        rows: roster.map(student => [String(enrollmentByStudent.get(student.id)?.rollNo || ""), student.id, student.name, cls?.level || "", assignment?.academicYear || ""]),
    });

    return <div className="operations-page teacher-classes-page">
        <PageHead title="My Assigned Classes" description="Classes and students connected to your current Teacher Class assignments." onExport={assignment ? exportRoster : undefined}/>
        {!teacher && <div className="panel teacher-link-warning"><h2>Teacher account is not linked</h2><p>Use the same email for the user and teacher records.</p></div>}
        {!!teacher && <>
            <section className="teacher-assignment-grid">{assignments.map(item => {
                const schoolClass = classes.find(c => c.id === item.classId);
                const count = db.students.filter(student => student.classId === item.classId && student.status === "Active").length;
                return <button key={item.id} className={`panel teacher-assignment-card ${assignment?.id === item.id ? "active" : ""}`} onClick={() => setAssignmentId(item.id)}>
                    <b>{schoolClass?.name || item.classId}</b><span>{item.subject}</span><small>{count} students · Subject Teacher</small>
                </button>;
            })}</section>
            {!assignments.length && <div className="panel teacher-link-warning"><h2>No assigned classes</h2><p>An administrator must add your assignments in Enrollments → Teacher Classes.</p></div>}
            {assignment && <section className="panel template-datatable">
                <div className="panel-heading"><div><h2>{cls?.name} Student List</h2><p>{assignment.subject} · {roster.length} active students</p></div></div>
                <div className="table-wrap"><table><thead><tr><th>#</th><th>Roll No</th><th>Student ID</th><th>Student</th><th>Status</th></tr></thead><tbody>
                    {roster.map((student, index) => <tr key={student.id}><td>{index + 1}</td><td><b>{String(enrollmentByStudent.get(student.id)?.rollNo || "—")}</b></td><td><b className="record-id">{student.id}</b></td><td><b className="text-title">{student.name}</b></td><td><StatusBadge value={student.status}/></td></tr>)}
                </tbody></table></div>
            </section>}
        </>}
    </div>;
}
