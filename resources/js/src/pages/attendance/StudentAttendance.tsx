import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { settle } from "../../lib/remote";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import StatusBadge from "../../components/StatusBadge";
import DataTable, { sheetFromColumns } from "../../components/DataTable";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import { ACADEMIC_YEAR, collectionApi, formatDate, PERIODS, useDb } from "../../lib/schoolData";
import type { IRootState } from "../../store";
import { latestDay, StudentMarks } from "./helpers";
import { RegisterRow, useAttendanceRegister } from "./useAttendanceRegister";
import StudentMarkSheet from "./StudentMarkSheet";

/** Period attendance: teachers mark only their assigned class/subject; administrators review all saved records. */
export default function StudentAttendance() {
    const { db, version } = useDb();
    const { classes, students, enrollments, attendance, subjectClasses, teachers, staff, timetable, terms } = db;
    const user = useSelector((state: IRootState) => state.auth.user);
    const linkedTeacher = [...teachers, ...staff].find(person => String(person.userId || "") === String(user?.id || ""));
    const academicYear = ACADEMIC_YEAR;
    const yearTerms = terms.filter(term => term.academicYear === academicYear);
    const activeTerm = String(yearTerms.find(item => item.isCurrent === "Yes")?.id || "");
    const assignments = subjectClasses.filter(item => item.academicYear === academicYear && item.status !== "Inactive" && (!linkedTeacher || item.teacherId === linkedTeacher.id));
    const [assignmentId, setAssignmentId] = useState(assignments[0]?.id || "");
    const assignment = assignments.find(item => item.id === assignmentId) || assignments[0];
    const [view, setView] = useState<"mark" | "register">("mark");
    const classId = String(assignment?.classId || (!linkedTeacher ? classes.find(c => c.academicYear === academicYear)?.id : "") || "");
    const [date, setDate] = useState(latestDay());
    const lessonSlots = timetable.filter(slot => slot.academicYear === academicYear && slot.term === activeTerm && slot.classId === classId
        && slot.subject === assignment?.subject && (!assignment?.teacherId || slot.teacherId === assignment.teacherId));
    const periods = [...new Set(lessonSlots.map(slot => PERIODS[slot.period]?.number || slot.period + 1))].sort((a, b) => a - b);
    const [period, setPeriod] = useState(periods[0] || 1);
    useEffect(() => { if (periods.length && !periods.includes(period)) setPeriod(periods[0]); }, [assignment?.id, activeTerm, periods.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
    const [marks, setMarks] = useState<StudentMarks>({});
    const roster = useMemo(() => students
        .filter(s => s.classId === classId && s.status === "Active")
        .sort((a, b) => a.name.localeCompare(b.name)), [students, classId]);
    const rollNumbers = useMemo(() => Object.fromEntries(enrollments
        .filter(item => item.academicYear === academicYear && item.classId === classId)
        .map(item => [String(item.studentId), String(item.rollNo || "")])), [enrollments, academicYear, classId]);

    useEffect(() => {
        // load what is already recorded for this class and date
        setMarks(Object.fromEntries(roster.map(s => {
            const r = attendance.find(a => a.date === date && a.studentId === s.id && a.period === period);
            return [s.id, { status: r?.status || "Present", remark: r?.remark || "" }];
        })));
    }, [classId, date, period, roster.length, attendance]); // eslint-disable-line react-hooks/exhaustive-deps

    const recorded = attendance.filter(a => a.date === date && a.classId === classId && a.period === period).length;
    const [saving, setSaving] = useState(false);
    const save = async () => {
        const cls = classes.find(c => c.id === classId);
        setSaving(true);
        // existing marks keep their record (updated); new ones are added — the whole class in one request
        await settle(collectionApi("attendance").upsertMany(roster.map(s => {
            const existing = attendance.find(a => a.date === date && a.studentId === s.id && a.period === period);
            return {
                id: existing?.id || `${date}|${s.id}`,
                date,
                studentId: s.id,
                classId,
                academicYear,
                term: activeTerm,
                subject: String(assignment?.subject || ""),
                teacherId: String(assignment?.teacherId || linkedTeacher?.id || ""),
                period,
                status: marks[s.id]?.status || "Present",
                remark: marks[s.id]?.remark || "",
            };
        })), `Period ${period} attendance saved for ${cls?.name} on ${formatDate(date)}`);
        setSaving(false);
    };

    /* ------------------------------- Register -------------------------------- */
    const { register, registerColumns } = useAttendanceRegister(attendance, classId, roster, rollNumbers, version);
    const className = classes.find(c => c.id === classId)?.name;

    // exports follow the register as shown (search and sort applied)
    const shown = useRef<RegisterRow[]>(register);
    const exportRegister = (format: ExportFormat) => exportSheet(
        format,
        `Attendance Register ${classes.find(c => c.id === classId)?.name}`,
        sheetFromColumns(registerColumns, view === "register" ? shown.current : register),
    );

    return <div className="operations-page">
        <PageHead title="Student Attendance" description="Teachers record attendance by assigned class, subject and period; administrators review the saved register."
            onExport={exportRegister}/>
        <ModuleTabs group="attendance"/>
        <section className="panel filter-card">
            <label>
                Assigned Class / Subject
                <select value={assignment?.id || ""} onChange={e => setAssignmentId(e.target.value)}>
                    {!assignments.length && <option value="">No assigned classes</option>}
                    {assignments.map(item => <option key={item.id} value={item.id}>{classes.find(c => c.id === item.classId)?.name} · {item.subject}</option>)}
                </select>
            </label>
            <label>Academic Year<input value={academicYear} readOnly/></label>
            <label>Term<select value={activeTerm} disabled>{!activeTerm && <option value="">No current term configured</option>}{yearTerms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            {view === "mark" && <label>Period<select value={periods.length ? period : ""} onChange={e => setPeriod(Number(e.target.value))} disabled={!periods.length}>{!periods.length && <option value="">No scheduled periods</option>}{periods.map(value => { const slot = lessonSlots.find(item => (PERIODS[item.period]?.number || item.period + 1) === value); return <option key={value} value={value}>Period {value} · {slot?.startTime || ""}–{slot?.endTime || ""}</option>; })}</select></label>}
            {view === "mark" && <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)}/></label>}
            <div className="segmented">
                <button className={view === "mark" ? "active" : ""} onClick={() => setView("mark")}>Mark Attendance</button>
                <button className={view === "register" ? "active" : ""} onClick={() => setView("register")}>Attendance Register</button>
            </div>
            {view === "mark" && <div className="filter-meta"><StatusBadge value={recorded ? "Recorded" : "Not recorded"}/></div>}
        </section>
        {view === "mark"
            ? <>
                <StudentMarkSheet
                    title={<>{className} · {assignment?.subject} · Period {period} · {formatDate(date)}</>}
                    roster={roster}
                    rollNumbers={rollNumbers}
                    marks={marks}
                    setMarks={setMarks}
                    recorded={recorded}
                    saving={saving}
                    onSave={save}/>
            </>
            : <DataTable rows={register} columns={registerColumns} viewRef={shown} title={`Attendance Register ${className}`} selectable={false} pageSize={25}/>}
    </div>;
}
