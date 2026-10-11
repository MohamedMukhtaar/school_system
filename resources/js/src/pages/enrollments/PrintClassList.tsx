import { useMemo, useState } from "react";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import { ACADEMIC_YEAR, useDb } from "../../lib/schoolData";
import { exportSheet } from "../../lib/spreadsheet";

export default function PrintClassList() {
    const { db } = useDb();
    const [open, setOpen] = useState(false);
    const [academicYear, setAcademicYear] = useState(ACADEMIC_YEAR);
    const [classId, setClassId] = useState("");
    const classes = useMemo(() => db.classes.filter(item => item.academicYear === academicYear), [db.classes, academicYear]);
    const schoolClass = classes.find(item => item.id === classId);
    const rows = useMemo(() => db.enrollments
        .filter(item => item.academicYear === academicYear && item.classId === classId && item.status === "Active")
        .map(item => ({ enrollment: item, student: db.students.find(student => student.id === item.studentId) }))
        .filter(item => item.student)
        .sort((a, b) => Number(a.enrollment.rollNo || 0) - Number(b.enrollment.rollNo || 0)), [db.enrollments, db.students, academicYear, classId]);

    const changeYear = (value: string) => { setAcademicYear(value); setClassId(""); };
    const print = () => {
        if (!schoolClass) return;
        exportSheet("print", `${schoolClass.name} Class List`, {
            headers: ["Roll No", "Admission No", "Student Name", "Level", "Academic Year"],
            rows: rows.map(({ enrollment, student }) => [String(enrollment.rollNo || ""), student!.id, student!.name, schoolClass.level, academicYear]),
        }, `${schoolClass.level} · ${academicYear} · ${rows.length} students`);
    };

    return <>
        <button className="btn btn-secondary" onClick={() => setOpen(true)}><Icon name="printer" size={16}/> Print Class List</button>
        <Modal open={open} onClose={() => setOpen(false)} title="Print Class Student List" subtitle="A clean roll-number sheet for the teacher or classroom notice board."
            footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={!schoolClass || !rows.length} onClick={print}><Icon name="printer" size={15}/> Print {rows.length || ""} Students</button></>}>
            <div className="form-grid clean-form">
                <label className="field"><span>Academic Year <i>*</i></span><select value={academicYear} onChange={event => changeYear(event.target.value)}>{db.academicYears.map(year => <option key={year.id} value={year.id}>{year.id}{year.isCurrent === "Yes" ? " (Current)" : ""}</option>)}</select></label>
                <label className="field"><span>Class <i>*</i></span><select value={classId} onChange={event => setClassId(event.target.value)}><option value="">Select class</option>{classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            </div>
            {schoolClass && <p className="muted" style={{ marginTop: 18 }}>{rows.length} active students · sorted by roll number.</p>}
        </Modal>
    </>;
}
