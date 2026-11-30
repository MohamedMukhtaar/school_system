import { ReactNode, useState } from "react";
import Icon from "../components/Icon";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import { ACADEMIC_YEAR, DAYS, formatDate, gradeFor, PERIODS, Rec, Student, studentMetrics, Teacher, useDb } from "../lib/schoolData";

const dl = (items: [string, ReactNode][]) => <dl>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || "—"}</dd></div>)}</dl>;
const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Profile page for students and teachers (template "details" layout). */
export default function RecordDetails({ entity, row, onBack, onEdit }: { entity: string; row: Rec; onBack: () => void; onEdit?: () => void }) {
    const [tab, setTab] = useState("Overview");
    const { db } = useDb();
    const { classes, students, results, exams, grades, timetable, parents, enrollments, feePayments } = db;

    if (entity === "notices") {
        return <div className="record-details">
            <div className="details-heading page-header"><div className="page-title"><h4>Notice Details</h4><h6>Official school communication</h6></div><div className="details-actions"><button className="btn btn-light" onClick={onBack}><Icon name="arrowLeft" size={15}/> Back to Notices</button>{onEdit && <button className="btn btn-primary" onClick={onEdit}><Icon name="edit" size={15}/> Edit</button>}</div></div>
            <section className="panel detail-card">
                <h3><Icon name="logs" size={18}/> {String(row.title || "Notice")}</h3>
                <div>{dl([["Notice ID", row.id], ["Date", formatDate(String(row.date || ""))], ["Ku / Audience", row.audience], ["Office / Signatory", row.signatory], ["Status", <StatusBadge value={String(row.status || "Draft")}/>]])}</div>
            </section>
            <section className="panel detail-card"><h3>Message</h3><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>{String(row.body || "")}</p>{row.conclusion && <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8, marginTop: 20 }}>{String(row.conclusion)}</p>}</section>
        </div>;
    }

    if (entity === "teachers") {
        const t = row as unknown as Teacher;
        const slots = timetable.filter(s => s.teacherId === t.id);
        const classIds = [...new Set(slots.map(s => s.classId))];
        return <div className="record-details">
            <div className="details-heading page-header"><div className="page-title"><h4>Teacher Details</h4><h6>Profile, workload and teaching schedule</h6></div><div className="details-actions"><button className="btn btn-light" onClick={onBack}><Icon name="arrowLeft" size={15}/> Back to Teachers</button>{onEdit && <button className="btn btn-primary" onClick={onEdit}><Icon name="edit" size={15}/> Edit</button>}</div></div>
            <section className="details-profile panel"><div className="userimgname"><Avatar name={t.name} photo={t.photo} size="xl"/><div><h2>{t.name}</h2><p>{t.id} · {t.subject}</p></div></div><div><StatusBadge value={t.status}/><small>Weekly load</small><b>{slots.length} / {t.maxPeriods} periods</b></div></section>
            <div className="details-tabs">{[{ label: "Overview", icon: "dashboard" as const }, { label: "Timetable", icon: "calendar" as const }, { label: "Classes", icon: "users" as const }].map(item => <button key={item.label} className={tab === item.label ? "active" : ""} onClick={() => setTab(item.label)}><Icon name={item.icon} size={15}/><span>{item.label}</span></button>)}</div>
            {tab === "Overview" && <div className="details-grid">
                <section className="panel detail-card"><h3><Icon name="users" size={18}/> Personal Information</h3><div>{dl([["Employee ID", t.id], ["Full name", t.name], ["Gender", t.gender]])}{dl([["Qualification", t.qualification], ["Joining date", formatDate(t.joinDate)], ["Status", t.status]])}</div></section>
                <section className="panel detail-card"><h3><Icon name="book" size={18}/> Contact & Teaching</h3><div>{dl([["Phone", t.phone], ["Email", t.email]])}{dl([["Primary subject", t.subject], ["Assigned classes", classIds.map(id => classes.find(c => c.id === id)?.name || id).join(", ")]])}</div></section>
            </div>}
            {tab === "Timetable" && <section className="panel mini-timetable table-wrap"><table><thead><tr><th>Period</th>{DAYS.map(d => <th key={d}>{d}</th>)}</tr></thead><tbody>{PERIODS.map((p, i) => <tr key={p.label}><th>{p.label}<small>{p.time}</small></th>{DAYS.map(d => { const s = slots.find(x => x.day === d && x.period === i); return <td key={d}>{p.isBreak ? <em>Break</em> : s ? <><b>{classes.find(c => c.id === s.classId)?.name}</b><small>{s.subject} · {s.room}</small></> : <span className="free">Free</span>}</td>; })}</tr>)}</tbody></table></section>}
            {tab === "Classes" && <section className="panel detail-card"><h3>Classes Taught</h3><div className="chip-list">{classIds.length ? classIds.map(id => <span key={id} className="chip">{classes.find(c => c.id === id)?.name} · {slots.filter(s => s.classId === id).length} periods</span>) : <p>No periods scheduled yet.</p>}</div></section>}
        </div>;
    }

    const s = row as unknown as Student;
    const cls = classes.find(c => c.id === s.classId);
    const metrics = studentMetrics(s);
    const classmates = students.filter(x => x.classId === s.classId && x.status === "Active");
    const examRows = exams.flatMap(exam => {
        const mine = results.filter(r => r.examId === exam.id && r.studentId === s.id);
        if (!mine.length) return [];
        const avgOf = (id: string) => { const list = results.filter(r => r.examId === exam.id && r.studentId === id); return list.reduce((a, r) => a + r.marks, 0) / Math.max(1, list.length); };
        const average = avgOf(s.id);
        return [{ exam, average, total: mine.reduce((a, r) => a + r.marks, 0), subjects: mine.length, position: classmates.map(c => avgOf(c.id)).filter(a => a > average).length + 1, grade: gradeFor(average, grades) }];
    });
    const guardians = parents.filter(p => p.studentId === s.id);
    const history = enrollments.filter(e => e.studentId === s.id).sort((a, b) => String(b.academicYear).localeCompare(String(a.academicYear)));
    const receipts = feePayments.filter(p => p.studentId === s.id);

    return <div className="record-details">
        <div className="details-heading page-header"><div className="page-title"><h4>Student Details</h4><h6>Complete student profile, academic, attendance and fee information</h6></div><div className="details-actions"><button className="btn btn-light" onClick={onBack}><Icon name="arrowLeft" size={15}/> Back to Students</button>{onEdit && <button className="btn btn-primary" onClick={onEdit}><Icon name="edit" size={15}/> Edit</button>}</div></div>
        <section className="details-profile panel"><div className="userimgname"><Avatar name={s.name} photo={s.photo} size="xl"/><div><h2>{s.name}</h2><p>{s.id} · {cls?.name || s.classId}</p></div></div><div><StatusBadge value={s.status}/><small>Attendance rate</small><b>{metrics.rate.toFixed(1)}%</b></div></section>
        <div className="details-tabs">{[{ label: "Overview", icon: "dashboard" as const }, { label: "Academic", icon: "book" as const }, { label: "Attendance", icon: "calendar" as const }, { label: "Fees", icon: "money" as const }].map(item => <button key={item.label} className={tab === item.label ? "active" : ""} onClick={() => setTab(item.label)}><Icon name={item.icon} size={15}/><span>{item.label}</span></button>)}</div>
        {tab === "Overview" && <div className="details-grid">
            <section className="panel detail-card"><h3><Icon name="users" size={18}/> Personal Information</h3><div>{dl([["Admission No", s.id], ["Full name", s.name], ["Date of birth", formatDate(s.dob)]])}{dl([["Gender", s.gender], ["Class", cls?.name], ["Admission date", formatDate(s.admissionDate)]])}</div></section>
            <section className="panel detail-card"><h3><Icon name="roles" size={18}/> Guardians & Contact</h3><div>{dl([["Guardian", guardians.map(g => `${g.name} (${g.relationship})`).join(", ") || s.guardian], ["Guardian phone", guardians[0]?.phone || s.phone]])}{dl([["Email", s.email], ["Address", s.address]])}</div></section>
        </div>}
        {tab === "Academic" && <>
            <section className="panel template-datatable"><div className="panel-heading"><div><h2>Examination Summary</h2><p>{cls?.name} · Academic year {ACADEMIC_YEAR}</p></div></div><div className="table-wrap"><table><thead><tr><th>Exam</th><th>Term</th><th>Subjects</th><th>Total</th><th>Average</th><th>Grade</th><th>Position</th></tr></thead><tbody>{examRows.map(r => <tr key={r.exam.id}><td><b>{r.exam.name}</b></td><td>{r.exam.term}</td><td>{r.subjects}</td><td>{r.total} / {r.subjects * r.exam.maxMarks}</td><td>{r.average.toFixed(1)}%</td><td><span className={`grade-badge g-${r.grade.id.replace("+", "plus")}`}>{r.grade.id}</span></td><td>{r.position} of {classmates.length}</td></tr>)}{!examRows.length && <tr><td colSpan={7} className="dt-empty"><b>No results recorded yet.</b></td></tr>}</tbody></table></div></section>
            <section className="panel template-datatable"><div className="panel-heading"><div><h2>Class History</h2><p>Enrollments by academic year</p></div></div><div className="table-wrap"><table><thead><tr><th>Academic Year</th><th>Class</th><th>Roll No</th><th>Status</th></tr></thead><tbody>{history.map(e => <tr key={e.id}><td>{e.academicYear}</td><td>{classes.find(c => c.id === e.classId)?.name || e.classId}</td><td>{e.rollNo}</td><td><StatusBadge value={String(e.status)}/></td></tr>)}</tbody></table></div></section>
        </>}
        {tab === "Attendance" && <section className="panel detail-card"><h3><Icon name="calendar" size={18}/> Attendance Summary</h3><div>{dl([["School days recorded", metrics.schoolDays], ["Present days", metrics.present], ["Absent days", metrics.absent]])}{dl([["Late arrivals", metrics.late], ["Excused", metrics.excused], ["Attendance rate", `${metrics.rate.toFixed(1)}%`]])}</div></section>}
        {tab === "Fees" && <>
            <section className="panel detail-card"><h3><Icon name="money" size={18}/> Fee Summary</h3><div>{dl([["Monthly tuition", money(metrics.monthlyFee)], ["Expected this term", money(metrics.expected)]])}{dl([["Paid", money(metrics.paid)], ["Outstanding", money(metrics.balance)], ["Status", metrics.balance ? "Has balance" : "Cleared"]])}</div></section>
            <section className="panel template-datatable"><div className="panel-heading"><div><h2>Receipts</h2><p>{receipts.length} payments</p></div></div><div className="table-wrap"><table><thead><tr><th>Receipt No</th><th>Fee Type</th><th>Amount</th><th>Date</th><th>Method</th><th>Status</th></tr></thead><tbody>{receipts.map(r => <tr key={r.id}><td>{r.id}</td><td>{r.feeType}</td><td>{money(Number(r.amount))}</td><td>{formatDate(String(r.date))}</td><td>{r.method}</td><td><StatusBadge value={String(r.status)}/></td></tr>)}</tbody></table></div></section>
        </>}
    </div>;
}
