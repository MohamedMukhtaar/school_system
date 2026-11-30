import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { settle } from "../../lib/remote";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import StatusBadge from "../../components/StatusBadge";
import DataTable, { sheetFromColumns } from "../../components/DataTable";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import { ACADEMIC_YEAR, collectionApi, formatDate, todayIso, useDb } from "../../lib/schoolData";
import type { IRootState } from "../../store";
import { StudentMarks } from "./helpers";
import { RegisterRow, useAttendanceRegister } from "./useAttendanceRegister";
import StudentMarkSheet from "./StudentMarkSheet";

/** Daily class attendance. Teachers see assigned classes and may record today only. */
export default function StudentAttendance() {
    const navigate = useNavigate();
    const { classId: classIdParam } = useParams();
    const { db, version } = useDb();
    const { classes, students, enrollments, attendance, teachers, subjectClasses, terms } = db;
    const user = useSelector((state: IRootState) => state.auth.user);
    const linkedTeacher = teachers.find(person => String(person.userId || "") === String(user?.id || ""));
    const isTeacherAccount = !!user?.roles?.some(role => role.name.toLowerCase() === "teacher");
    const academicYear = ACADEMIC_YEAR;
    const activeTerm = String(terms.find(term => term.academicYear === academicYear && term.isCurrent === "Yes")?.id || "");
    const today = todayIso();
    const [date, setDate] = useState(today);
    const [registerDate, setRegisterDate] = useState("");
    const [view, setView] = useState<"mark" | "register">("mark");

    const assignedClassIds = useMemo(() => new Set(subjectClasses
        .filter(item => item.academicYear === academicYear && item.status !== "Inactive" && (!isTeacherAccount || item.teacherId === linkedTeacher?.id))
        .map(item => String(item.classId))), [subjectClasses, academicYear, isTeacherAccount, linkedTeacher?.id]);
    const classOptions = useMemo(() => classes
        .filter(item => item.status === "Active" && (!isTeacherAccount || assignedClassIds.has(item.id)))
        .sort((a, b) => a.name.localeCompare(b.name)), [classes, isTeacherAccount, assignedClassIds]);
    const [classId, setClassId] = useState(classIdParam || "");
    useEffect(() => {
        const routeClass = classIdParam || "";
        if (routeClass !== classId) setClassId(routeClass);
    }, [classIdParam]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (classId && classOptions.length && !classOptions.some(item => item.id === classId)) {
            setClassId("");
            navigate("/attendance/students", { replace: true });
        }
    }, [classOptions, classId, navigate]);
    const selectClass = (nextClassId: string) => {
        setClassId(nextClassId);
        navigate(nextClassId ? `/attendance/students/${encodeURIComponent(nextClassId)}` : "/attendance/students");
    };
    const period = 0;
    const className = classes.find(item => item.id === classId)?.name || "";

    const activeEnrollmentRows = useMemo(() => enrollments.filter(item =>
        item.academicYear === academicYear && item.classId === classId
        && !["Inactive", "Transferred", "Promoted", "Graduated"].includes(item.status)), [enrollments, academicYear, classId]);
    const enrollmentByStudent = useMemo(() => new Map(activeEnrollmentRows.map(item => [String(item.studentId), item])), [activeEnrollmentRows]);
    const roster = useMemo(() => students
        .filter(student => enrollmentByStudent.has(student.id) && student.status === "Active")
        .sort((a, b) => {
            const aRoll = Number(enrollmentByStudent.get(a.id)?.rollNo) || Number.MAX_SAFE_INTEGER;
            const bRoll = Number(enrollmentByStudent.get(b.id)?.rollNo) || Number.MAX_SAFE_INTEGER;
            return aRoll - bRoll || a.name.localeCompare(b.name);
        }), [students, enrollmentByStudent]);
    const rollNumbers = useMemo(() => Object.fromEntries(activeEnrollmentRows.map(item => [String(item.studentId), String(item.rollNo || "")])), [activeEnrollmentRows]);

    const [marks, setMarks] = useState<StudentMarks>({});
    useEffect(() => {
        setMarks(Object.fromEntries(roster.map(student => {
            const row = attendance.find(item => item.date === date && item.studentId === student.id && item.classId === classId && item.period === period);
            return [student.id, { status: row?.status || "Present", remark: row?.remark || "" }];
        })));
    }, [classId, date, roster, attendance]);

    const recorded = classId ? attendance.filter(item => item.date === date && item.classId === classId && item.period === period).length : 0;
    const [saving, setSaving] = useState(false);
    const save = async () => {
        if (!classId || (isTeacherAccount && (!linkedTeacher || date !== today))) return;
        setSaving(true);
        await settle(collectionApi("attendance").upsertMany(roster.map(student => {
            const existing = attendance.find(item => item.date === date && item.studentId === student.id && item.classId === classId && item.period === period);
            return {
                id: existing?.id || `${date}|${student.id}|daily`, date, studentId: student.id, classId,
                academicYear, term: activeTerm, subject: "", teacherId: linkedTeacher?.id || "", period,
                status: marks[student.id]?.status || "Present", remark: marks[student.id]?.remark || "",
            };
        })), `Daily attendance saved for ${className} · ${formatDate(date)}`);
        setSaving(false);
    };

    const currentYearAttendance = useMemo(() => attendance.filter(item => item.academicYear === academicYear
        && (!registerDate || item.date === registerDate)), [attendance, academicYear, registerDate]);
    const { register, registerColumns } = useAttendanceRegister(currentYearAttendance, classId, roster, rollNumbers, version);
    const shown = useRef<RegisterRow[]>(register);
    const exportRegister = (format: ExportFormat) => exportSheet(format, `Attendance Register ${className || "Class"}`, sheetFromColumns(registerColumns, view === "register" ? shown.current : register));

    return <div className="operations-page">
        <PageHead title="Student Attendance" description="Select a class to load its current students and record daily attendance." onExport={classId ? exportRegister : undefined}/>
        <ModuleTabs group="attendance"/>
        <section className="panel filter-card">
            <label>Date<input type="date" value={date} max={today} disabled={isTeacherAccount} onChange={event => setDate(event.target.value)}/></label>
            <label className="attendance-lesson-select">Class
                <select value={classId} onChange={event => selectClass(event.target.value)} disabled={!classOptions.length}>
                    {!classOptions.length && <option value="">No assigned classes</option>}
                    {!!classOptions.length && <option value="">Select class</option>}
                    {classOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
            </label>
            <div className="segmented">
                <button type="button" className={view === "mark" ? "active" : ""} onClick={() => setView("mark")}><Icon name="check" size={15}/><span>Mark Attendance</span></button>
                <button type="button" className={view === "register" ? "active" : ""} onClick={() => setView("register")}><Icon name="book" size={15}/><span>Attendance Register</span></button>
            </div>
            {view === "mark" && !!classId && <div className="filter-meta"><StatusBadge value={recorded ? "Recorded" : "Not recorded"}/></div>}
        </section>
        {!classId ? null : view === "mark"
            ? <StudentMarkSheet title={classId ? <>{className} · Daily Attendance · {formatDate(date)}</> : <>Select a class</>}
                roster={roster} rollNumbers={rollNumbers} marks={marks} setMarks={setMarks} recorded={recorded} saving={saving} onSave={save}/>
            : <DataTable rows={register} columns={registerColumns} viewRef={shown} title={`Attendance Register ${className || ""}`} selectable={false} pageSize={25}
                filters={<><label className="date-filter">Date<input type="date" value={registerDate} max={today} onChange={event => setRegisterDate(event.target.value)}/></label>
                    {registerDate && <button type="button" className="btn btn-light compact" onClick={() => setRegisterDate("")}>Clear Date</button>}</>}/>} 
    </div>;
}
