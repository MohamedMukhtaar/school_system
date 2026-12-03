import { useEffect, useMemo, useState } from "react";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import SearchSelect from "../../components/SearchSelect";
import { settle } from "../../lib/remote";
import { collectionApi, formatDate, useDb } from "../../lib/schoolData";
import { StudentMarks } from "./helpers";
import ExamAttendanceSheet from "./ExamAttendanceSheet";

/** Exam Attendance (table exam_attendance): who sat each scheduled exam paper. Separate from the daily attendance. */
export default function ExamAttendance() {
    const { db } = useDb();
    const { exams, examSchedules, students, classes, shifts, examAttendance } = db;
    // start on an exam that has papers scheduled
    const firstScheduled = exams.find(e => examSchedules.some(s => s.examId === e.id))?.id || exams[0]?.id || "";
    const [examId, setExamId] = useState(firstScheduled);
    useEffect(() => { if (!examId && firstScheduled) setExamId(firstScheduled); }, [examId, firstScheduled]);
    const [shiftId, setShiftId] = useState(shifts.find(shift => shift.status === "Active")?.id || "");
    const selectedShift = shifts.find(shift => shift.id === shiftId);
    useEffect(() => { if (!shifts.some(shift => shift.id === shiftId)) setShiftId(shifts.find(shift => shift.status === "Active")?.id || ""); }, [shifts.length]); // eslint-disable-line react-hooks/exhaustive-deps
    const schedules = useMemo(() => examSchedules.filter(s => s.examId === examId && classes.some(c => c.id === s.classId && c.shift === selectedShift?.name)), [examSchedules, examId, classes, selectedShift?.name]);
    const [scheduleId, setScheduleId] = useState("");
    useEffect(() => {
        if (!schedules.some(s => s.id === scheduleId)) setScheduleId(schedules[0]?.id || "");
    }, [schedules, scheduleId]);
    const schedule = schedules.find(s => s.id === scheduleId);
    const className = (id: unknown) => classes.find(c => c.id === id)?.name || "";

    const roster = useMemo(
        () => students.filter(s => s.classId === schedule?.classId && s.status === "Active").sort((a, b) => a.name.localeCompare(b.name)),
        [students, schedule?.classId],
    );
    const saved = (studentId: string) => examAttendance.find(a => a.scheduleId === scheduleId && a.studentId === studentId);

    const [marks, setMarks] = useState<StudentMarks>({});
    useEffect(() => {
        setMarks(Object.fromEntries(roster.map(student => {
            const row = saved(student.id);
            return [student.id, { status: (row?.status || "Present") as StudentMarks[string]["status"], remark: String(row?.remark || "") }];
        })));
    }, [scheduleId, roster.length, examAttendance]); // eslint-disable-line react-hooks/exhaustive-deps

    const [saving, setSaving] = useState(false);
    const save = async () => {
        setSaving(true);
        await settle(collectionApi("examAttendance").upsertMany(roster.map(student => ({
            id: String(saved(student.id)?.id || ""), scheduleId, studentId: student.id,
            status: marks[student.id]?.status || "Present", remark: marks[student.id]?.remark || "",
        }))), "Exam attendance saved");
        setSaving(false);
    };

    return <div className="operations-page">
        <PageHead title="Exam Attendance" description="Who sat each scheduled exam paper (kept apart from the daily student attendance)."/>
        <ModuleTabs group="exams"/>
        <section className="panel filter-card">
            <div className="field"><span>Exam</span>
                <SearchSelect value={examId} onChange={setExamId} choices={exams.map(exam => ({ value: exam.id, label: exam.name }))} placeholder="Select exam"/>
            </div>
            <div className="field"><span>Shift</span>
                <SearchSelect value={shiftId} onChange={setShiftId} choices={shifts.filter(shift => shift.status === "Active").map(shift => ({ value: shift.id, label: String(shift.name || "") }))} placeholder="Select shift"/>
            </div>
            <div className="field attendance-lesson-select"><span>Exam Schedule</span>
                <SearchSelect value={scheduleId} onChange={setScheduleId} choices={schedules.map(item => ({ value: item.id, label: `${item.subject} · ${className(item.classId)} · ${formatDate(String(item.date))}` }))} placeholder="Select a paper"/>
            </div>
        </section>
        <section className="panel template-datatable">
            <div className="panel-heading">
                <div>
                    <h2>{schedule ? `${schedule.subject} · ${className(schedule.classId)}` : "Choose an exam paper"}</h2>
                    <p>Present, absent, late or excused for this paper only.</p>
                </div>
            </div>
            <ExamAttendanceSheet roster={roster} marks={marks} onChange={setMarks}/>
            <div className="attendance-submit">
                <span className="muted">{examAttendance.filter(a => a.scheduleId === scheduleId).length} recorded</span>
                <button className="btn btn-primary" onClick={() => void save()} disabled={saving || !scheduleId || !roster.length}>
                    <Icon name="check" size={15}/> Save Exam Attendance
                </button>
            </div>
        </section>
    </div>;
}
