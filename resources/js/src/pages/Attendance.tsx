import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { settle } from "../lib/remote";
import Icon from "../components/Icon";
import PageHead from "../components/PageHead";
import ModuleTabs from "../components/ModuleTabs";
import StatusBadge from "../components/StatusBadge";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import { ExportFormat, exportSheet } from "../lib/spreadsheet";
import { Attendance as AttendanceRecord, collectionApi, formatDate, recentSchoolDays, StaffAttendance, useDb } from "../lib/schoolData";

const STUDENT_STATUSES: AttendanceRecord["status"][] = ["Present", "Absent", "Late", "Excused"];
const STAFF_STATUSES: StaffAttendance["status"][] = ["Present", "Absent", "Late", "On Leave"];
const latestDay = () => recentSchoolDays(1, new Date())[0];

export default function Attendance() {
    const { pathname } = useLocation();
    if (pathname === "/exams/attendance") return <ExamAttendancePage/>;
    return pathname.endsWith("/staff") ? <StaffAttendancePage/> : <StudentAttendancePage/>;
}

function ExamAttendancePage() {
    const { db } = useDb();
    const { exams, examSchedules, students, classes, examAttendance } = db;
    const [examId, setExamId] = useState(exams[0]?.id || "");
    const schedules = useMemo(() => examSchedules.filter(s => s.examId === examId), [examSchedules, examId]);
    const [scheduleId, setScheduleId] = useState("");
    useEffect(() => { if (!schedules.some(s => s.id === scheduleId)) setScheduleId(schedules[0]?.id || ""); }, [schedules, scheduleId]);
    const schedule = schedules.find(s => s.id === scheduleId);
    const roster = useMemo(() => students.filter(s => s.classId === schedule?.classId && s.status === "Active").sort((a, b) => a.name.localeCompare(b.name)), [students, schedule?.classId]);
    const [marks, setMarks] = useState<Record<string, { status: AttendanceRecord["status"]; remark: string }>>({});
    useEffect(() => setMarks(Object.fromEntries(roster.map(student => {
        const saved = examAttendance.find(a => a.scheduleId === scheduleId && a.studentId === student.id);
        return [student.id, { status: (saved?.status || "Present") as AttendanceRecord["status"], remark: String(saved?.remark || "") }];
    }))), [scheduleId, roster.length, examAttendance]); // eslint-disable-line react-hooks/exhaustive-deps
    const [saving, setSaving] = useState(false);
    const save = async () => {
        setSaving(true);
        await settle(collectionApi("examAttendance").upsertMany(roster.map(student => {
            const saved = examAttendance.find(a => a.scheduleId === scheduleId && a.studentId === student.id);
            return { id: saved?.id || "", scheduleId, studentId: student.id, status: marks[student.id]?.status || "Present", remark: marks[student.id]?.remark || "" };
        })), "Exam attendance saved");
        setSaving(false);
    };
    return <div className="operations-page">
        <PageHead title="Exam Attendance" description="Record attendance separately for each scheduled exam paper."/>
        <ModuleTabs group="exams"/>
        <section className="panel filter-card">
            <label>Exam<select value={examId} onChange={e => setExamId(e.target.value)}>{exams.map(exam => <option key={exam.id} value={exam.id}>{exam.name}</option>)}</select></label>
            <label>Scheduled Paper<select value={scheduleId} onChange={e => setScheduleId(e.target.value)}><option value="">Select schedule</option>{schedules.map(item => <option key={item.id} value={item.id}>{item.subject} · {classes.find(c => c.id === item.classId)?.name} · {formatDate(String(item.date))}</option>)}</select></label>
        </section>
        <section className="panel template-datatable">
            <div className="panel-heading"><div><h2>{schedule ? `${schedule.subject} · ${classes.find(c => c.id === schedule.classId)?.name}` : "Choose a scheduled paper"}</h2><p>Attendance here does not alter daily student attendance.</p></div></div>
            <div className="table-wrap"><table><thead><tr><th>#</th><th>Admission No</th><th>Student</th>{STUDENT_STATUSES.map(status => <th key={status} className="align-center">{status}</th>)}<th>Remark</th></tr></thead><tbody>
                {roster.map((student, index) => <tr key={student.id}><td>{index + 1}</td><td><span className="record-id">{student.id}</span></td><td><b className="text-title">{student.name}</b></td>{STUDENT_STATUSES.map(status => <td key={status} className="align-center"><input className={`attendance-radio ${status.toLowerCase()}`} type="radio" name={`exam-${student.id}`} checked={marks[student.id]?.status === status} onChange={() => setMarks({ ...marks, [student.id]: { status, remark: marks[student.id]?.remark || "" } })}/></td>)}<td><input className="table-input" value={marks[student.id]?.remark || ""} onChange={e => setMarks({ ...marks, [student.id]: { status: marks[student.id]?.status || "Present", remark: e.target.value } })}/></td></tr>)}
                {!roster.length && <tr><td colSpan={8} className="dt-empty"><b>No students for this scheduled exam.</b></td></tr>}
            </tbody></table></div>
            <div className="attendance-submit"><span className="muted">{examAttendance.filter(a => a.scheduleId === scheduleId).length} recorded</span><button className="btn btn-primary" onClick={save} disabled={saving || !scheduleId || !roster.length}><Icon name="check" size={15}/> Save Exam Attendance</button></div>
        </section>
    </div>;
}

function StudentAttendancePage() {
    const { db, version } = useDb();
    const { classes, students, attendance } = db;
    const [view, setView] = useState<"mark" | "register">("mark");
    const [classId, setClassId] = useState(classes[0]?.id || "");
    const [date, setDate] = useState(latestDay());
    const [marks, setMarks] = useState<Record<string, { status: AttendanceRecord["status"]; remark: string }>>({});
    const roster = useMemo(() => students.filter(s => s.classId === classId && s.status === "Active").sort((a, b) => a.name.localeCompare(b.name)), [students, classId]);

    useEffect(() => {
        // load what is already recorded for this class and date
        setMarks(Object.fromEntries(roster.map(s => { const r = attendance.find(a => a.date === date && a.studentId === s.id); return [s.id, { status: r?.status || "Present", remark: r?.remark || "" }]; })));
    }, [classId, date, roster.length, attendance]); // eslint-disable-line react-hooks/exhaustive-deps

    const recorded = attendance.filter(a => a.date === date && a.classId === classId).length;
    const [saving, setSaving] = useState(false);
    const save = async () => {
        const cls = classes.find(c => c.id === classId);
        setSaving(true);
        // existing marks keep their record (updated); new ones are added — the whole class in one request
        await settle(collectionApi("attendance").upsertMany(roster.map(s => { const existing = attendance.find(a => a.date === date && a.studentId === s.id); return { id: existing?.id || `${date}|${s.id}`, date, studentId: s.id, classId, status: marks[s.id]?.status || "Present", remark: marks[s.id]?.remark || "" }; })), `Attendance saved for ${cls?.name} on ${formatDate(date)}`);
        setSaving(false);
    };

    /* ------------------------------- Register -------------------------------- */
    const days = useMemo(() => [...new Set(attendance.filter(a => a.classId === classId).map(a => a.date))].sort().slice(-10), [attendance, classId]);
    type RegisterRow = { id: string; name: string; marks: Record<string, string>; present: number; absent: number; rate: number };
    const register = useMemo<RegisterRow[]>(() => roster.map(s => {
        const mine = attendance.filter(a => a.studentId === s.id);
        const present = mine.filter(a => a.status === "Present" || a.status === "Late").length;
        return { id: s.id, name: s.name, marks: Object.fromEntries(days.map(d => [d, mine.find(a => a.date === d)?.status || ""])), present, absent: mine.filter(a => a.status === "Absent").length, rate: mine.length ? present / mine.length * 100 : 0 };
    }), [roster, days, version]); // eslint-disable-line react-hooks/exhaustive-deps
    const registerColumns: Column<RegisterRow>[] = [
        { key: "id", header: "Admission No", render: r => <span className="record-id">{r.id}</span> },
        { key: "name", header: "Student", render: r => <b className="text-title">{r.name}</b> },
        ...days.map(d => ({ key: d, header: new Date(d + "T00:00:00").toLocaleDateString("en-US", { day: "2-digit", month: "short" }), align: "center" as const, value: (r: RegisterRow) => r.marks[d] || "", render: (r: RegisterRow) => r.marks[d] ? <span className={`att-mark ${r.marks[d].toLowerCase()}`} title={r.marks[d]}>{r.marks[d][0]}</span> : "—" })),
        { key: "present", header: "Present", align: "center" },
        { key: "absent", header: "Absent", align: "center" },
        { key: "rate", header: "Rate", value: r => Number(r.rate.toFixed(1)), render: r => <StatusBadge value={`${r.rate.toFixed(0)}%`}/> },
    ];

    // exports follow the register as shown (search and sort applied)
    const shown = useRef<RegisterRow[]>(register);
    const exportRegister = (format: ExportFormat) => exportSheet(format, `Attendance Register ${classes.find(c => c.id === classId)?.name}`, sheetFromColumns(registerColumns, view === "register" ? shown.current : register));

    return <div className="operations-page">
        <PageHead title="Student Attendance" description="Record daily attendance per class and review the attendance register."
            onExport={exportRegister}/>
        <ModuleTabs group="attendance"/>
        <section className="panel filter-card">
            <label>Class<select value={classId} onChange={e => setClassId(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            {view === "mark" && <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)}/></label>}
            <div className="segmented"><button className={view === "mark" ? "active" : ""} onClick={() => setView("mark")}>Mark Attendance</button><button className={view === "register" ? "active" : ""} onClick={() => setView("register")}>Attendance Register</button></div>
            {view === "mark" && <div className="filter-meta"><StatusBadge value={recorded ? "Recorded" : "Not recorded"}/></div>}
        </section>
        {view === "mark" ? <>
            <section className="panel template-datatable">
                <div className="panel-heading"><div><h2>{classes.find(c => c.id === classId)?.name} · {formatDate(date)}</h2><p>Select a status for each student, then save.</p></div><button className="btn btn-light compact" onClick={() => setMarks(Object.fromEntries(roster.map(s => [s.id, { status: "Present", remark: marks[s.id]?.remark || "" }])))}>Mark All Present</button></div>
                <div className="table-wrap dt-scroll" style={{ maxHeight: 560 }}><table><thead><tr><th>#</th><th>Admission No</th><th>Student</th>{STUDENT_STATUSES.map(s => <th key={s} className="align-center">{s}</th>)}<th>Remark</th></tr></thead>
                    <tbody>{roster.map((s, i) => <tr key={s.id}><td>{i + 1}</td><td><span className="record-id">{s.id}</span></td><td><b className="text-title">{s.name}</b></td>
                        {STUDENT_STATUSES.map(status => <td key={status} className="align-center"><input className={`attendance-radio ${status.toLowerCase()}`} type="radio" name={s.id} checked={marks[s.id]?.status === status} onChange={() => setMarks({ ...marks, [s.id]: { status, remark: marks[s.id]?.remark || "" } })} aria-label={`${s.name} ${status}`}/></td>)}
                        <td><input className="table-input" value={marks[s.id]?.remark || ""} onChange={e => setMarks({ ...marks, [s.id]: { status: marks[s.id]?.status || "Present", remark: e.target.value } })} placeholder="Optional"/></td></tr>)}
                        {!roster.length && <tr><td colSpan={8} className="dt-empty"><b>No active students in this class.</b></td></tr>}</tbody></table></div>
                <div className="attendance-submit"><span className="muted">{recorded ? `Attendance already recorded for ${recorded} students — saving updates it.` : "Not yet recorded for this date."}</span><button className="btn btn-primary" onClick={save} disabled={saving || !roster.length}><Icon name="check" size={15}/> Save Attendance</button></div>
            </section>
        </> : <DataTable rows={register} columns={registerColumns} viewRef={shown} title={`Attendance Register ${classes.find(c => c.id === classId)?.name}`} selectable={false} pageSize={25}/>}
    </div>;
}

function StaffAttendancePage() {
    const { db } = useDb();
    const { teachers, staff, staffAttendance } = db;
    const [date, setDate] = useState(latestDay());
    const [dept, setDept] = useState("");
    const people = useMemo(() => [
        ...teachers.filter(t => t.status === "Active").map(t => ({ id: t.id, name: t.name, role: `Teacher · ${t.subject}`, department: t.department })),
        ...staff.filter(s => s.status === "Active").map(s => ({ id: s.id, name: String(s.name), role: String(s.designation), department: String(s.department) })),
    ].filter(p => !dept || p.department === dept), [teachers, staff, dept]);
    const [rows, setRows] = useState<Record<string, StaffAttendance>>({});
    useEffect(() => {
        setRows(Object.fromEntries(people.map(p => [p.id, staffAttendance.find(a => a.date === date && a.employeeId === p.id) || { id: `${date}|${p.id}`, date, employeeId: p.id, checkIn: "", checkOut: "", status: "Present" as const }])));
    }, [date, people.length, staffAttendance]); // eslint-disable-line react-hooks/exhaustive-deps
    const update = (id: string, patch: Partial<StaffAttendance>) => setRows({ ...rows, [id]: { ...rows[id], ...patch } });
    const [saving, setSaving] = useState(false);
    const save = async () => { setSaving(true); await settle(collectionApi("staffAttendance").upsertMany(people.map(p => rows[p.id])), `Staff attendance saved for ${formatDate(date)}`); setSaving(false); };
    const departments = [...new Set([...teachers.map(t => t.department), ...staff.map(s => String(s.department))])];

    return <div className="operations-page">
        <PageHead title="Staff Attendance" description="Check-in, check-out and daily status for teachers and staff."/>
        <ModuleTabs group="attendance"/>
        <section className="panel filter-card">
            <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)}/></label>
            <label>Department<select value={dept} onChange={e => setDept(e.target.value)}><option value="">All Departments</option>{departments.map(d => <option key={d}>{d}</option>)}</select></label>
        </section>
        <section className="panel template-datatable">
            <div className="table-wrap"><table><thead><tr><th>Employee ID</th><th>Name</th><th>Role</th><th>Department</th><th>Status</th><th>Check-in</th><th>Check-out</th></tr></thead>
                <tbody>{people.map(p => <tr key={p.id}><td><span className="record-id">{p.id}</span></td><td><b className="text-title">{p.name}</b></td><td>{p.role}</td><td>{p.department}</td>
                    <td><select className="table-input" value={rows[p.id]?.status || "Present"} onChange={e => update(p.id, { status: e.target.value as StaffAttendance["status"] })}>{STAFF_STATUSES.map(s => <option key={s}>{s}</option>)}</select></td>
                    <td><input className="table-input" type="time" value={rows[p.id]?.checkIn || ""} disabled={["Absent", "On Leave"].includes(rows[p.id]?.status)} onChange={e => update(p.id, { checkIn: e.target.value })}/></td>
                    <td><input className="table-input" type="time" value={rows[p.id]?.checkOut || ""} disabled={["Absent", "On Leave"].includes(rows[p.id]?.status)} onChange={e => update(p.id, { checkOut: e.target.value })}/></td></tr>)}</tbody></table></div>
            <div className="attendance-submit"><span className="muted">{staffAttendance.some(a => a.date === date) ? "Already recorded — saving updates it." : "Not yet recorded for this date."}</span><button className="btn btn-primary" onClick={save} disabled={saving}><Icon name="check" size={15}/> Save Attendance</button></div>
        </section>
    </div>;
}
