/* Columns of the Report Cards table. */
import type { Column } from "../../components/DataTable";
import type { SchoolClass, Student } from "../../lib/schoolData";
import { ordinal, percent, ReportCard } from "./shared";

export const reportCardColumns = (students: Student[], classes: SchoolClass[]): Column<ReportCard>[] => {
    const student = (id: string) => students.find(s => s.id === id);
    return [
        { key: "position", header: "Pos.", value: r => r.position, render: r => <span className={`position-badge p${Math.min(r.position || 4, 4)}`}>{ordinal(r.position)}</span> },
        { key: "studentId", header: "Admission No", render: r => <b className="record-id">{r.studentId}</b> },
        { key: "student", header: "Student", value: r => student(r.studentId)?.name || "", render: r => <b className="text-title">{student(r.studentId)?.name || "—"}</b> },
        { key: "classId", header: "Class", value: r => classes.find(c => c.id === r.classId)?.name || r.classId },
        { key: "term", header: "Term", value: r => `${r.term} ${r.academicYear}` },
        { key: "total", header: "Total", align: "center", value: r => r.totalMarks, render: r => <span><b>{r.totalMarks}</b> / {r.totalMax}</span> },
        { key: "average", header: "Average", value: r => r.average, render: r => percent(r.average) },
        { key: "gpa", header: "GPA", align: "center", value: r => r.gpa, render: r => r.gpa.toFixed(2) },
        { key: "grade", header: "Grade", value: r => r.grade, render: r => r.grade ? <span className={`grade-badge g-${r.grade.replace("+", "plus")}`}>{r.grade}</span> : "—" },
        { key: "teacherRemarks", header: "Teacher Remarks", className: "cell-long", render: r => <span title={r.teacherRemarks}>{r.teacherRemarks || "—"}</span> },
        { key: "status", header: "Status", render: r => <span className={`status-pill ${r.status === "Published" ? "" : "draft"}`}><i/> {r.status}</span> },
        { key: "updatedBy", header: "Who", value: r => r.updatedBy || "—" },
    ];
};
