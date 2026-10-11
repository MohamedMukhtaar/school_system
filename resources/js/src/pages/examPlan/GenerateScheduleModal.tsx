import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Modal from "../../components/Modal";
import axiosInstance from "../../utils/axios";
import { apiError } from "../../lib/remote";
import { examSchedules, exams as examStore } from "../../lib/remoteCollections";
import { DAYS, useCollection } from "../../lib/schoolData";

type Props = { open: boolean; onClose: () => void };
type Session = { start: string; end: string };
const WEEK = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const SESSION_SUGGESTIONS: Session[] = [
    { start: "08:00", end: "10:00" }, { start: "10:30", end: "12:30" },
    { start: "13:30", end: "15:30" }, { start: "16:00", end: "18:00" },
];
const apiOf = (row?: { apiId?: unknown; id: string }) => Number(row?.apiId ?? row?.id);

/**
 * Builds the timetable of exam papers: every class gets each of its subjects once, on the chosen week days and
 * sessions, never two papers at the same time, with a free invigilator. Classes of one grade sit the same paper together.
 */
export default function GenerateScheduleModal({ open, onClose }: Props) {
    const [exams] = useCollection("exams");
    const [classes] = useCollection("classes");
    const [shifts] = useCollection("shifts");
    const [subjectClasses] = useCollection("subjectClasses");
    const [examId, setExamId] = useState("");
    const exam = exams.find(e => e.id === examId);
    const [shiftId, setShiftId] = useState("");
    const selectedShift = shifts.find(shift => shift.id === shiftId);
    const yearClasses = useMemo(() => classes.filter(c => c.status === "Active" && c.shift === selectedShift?.name && (!exam?.academicYear || !c.academicYear || c.academicYear === exam.academicYear)), [classes, exam?.academicYear, selectedShift?.name]);
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [sessions, setSessions] = useState<Session[]>([{ start: "08:00", end: "10:00" }, { start: "10:30", end: "12:30" }]);
    const [days, setDays] = useState<Set<string>>(new Set(DAYS));
    const [startDate, setStartDate] = useState("");
    const [sameTime, setSameTime] = useState(true);
    const [busy, setBusy] = useState(false);

    useEffect(() => { if (open) setExamId(exams.find(e => e.status === "Scheduled")?.id || exams[0]?.id || ""); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (open && !shifts.some(shift => shift.id === shiftId)) setShiftId(shifts.find(shift => shift.status === "Active")?.id || ""); }, [open, shifts.length]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { setPicked(new Set(yearClasses.map(c => c.id))); setStartDate(String(exam?.startDate || "")); }, [examId, shiftId, yearClasses.length]); // eslint-disable-line react-hooks/exhaustive-deps

    const papersOf = (classId: string) => new Set(subjectClasses.filter(s => s.classId === classId && s.status !== "Inactive").map(s => s.subject)).size;
    const most = Math.max(0, ...[...picked].map(papersOf));
    const daysNeeded = sessions.length ? Math.ceil(most / sessions.length) : 0;
    const sessionProblem = useMemo(() => {
        const ordered = sessions.map((session, index) => ({ ...session, index })).sort((a, b) => a.start.localeCompare(b.start));
        const invalid = ordered.find(session => !session.start || !session.end || session.end <= session.start);
        if (invalid) return `Paper ${invalid.index + 1}: end time must be after start time.`;
        for (let i = 1; i < ordered.length; i++) {
            if (ordered[i].start < ordered[i - 1].end) return `Paper ${ordered[i].index + 1} overlaps Paper ${ordered[i - 1].index + 1}.`;
        }
        return "";
    }, [sessions]);
    const flip = (set: Set<string>, value: string) => { const next = new Set(set); if (next.has(value)) next.delete(value); else next.add(value); return next; };
    const setSession = (i: number, patch: Partial<Session>) => setSessions(sessions.map((s, n) => n === i ? { ...s, ...patch } : s));
    const addSession = () => {
        const next = SESSION_SUGGESTIONS.find(suggestion => !sessions.some(session => session.start === suggestion.start && session.end === suggestion.end));
        if (next) setSessions([...sessions, next]);
    };

    const generate = async () => {
        if (!exam || !shiftId || !picked.size || !sessions.length || !days.size) { toast.error("Choose the exam, shift, classes, sessions and week days."); return; }
        if (sessionProblem) { toast.error(sessionProblem); return; }
        setBusy(true);
        try {
            const response = await axiosInstance.post(`/school/exams/${apiOf(exam)}/generate-schedule`, {
                shift_id: apiOf(selectedShift), class_ids: yearClasses.filter(c => picked.has(c.id)).map(apiOf), sessions, days: [...days], start_date: startDate || null,
                same_time_per_grade: sameTime,
            });
            await Promise.all([examSchedules.load(true), examStore.load(true)]);
            toast.success(response.data?.message || "Exam schedule generated");
            onClose();
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    return <Modal open={open} onClose={onClose} size="wide" title="Generate Exam Schedule" subtitle="Every class gets each of its subjects once, with no clashes. The papers already scheduled for these classes are replaced."
        footer={<><button className="btn btn-cancel" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || !exam || !!sessionProblem} onClick={() => void generate()}>{busy ? "Generating…" : "Generate Schedule"}</button></>}>
        <div className="gen-grid">
            <label className="field"><span>Exam <i>*</i></span>
                <select required value={examId} onChange={e => setExamId(e.target.value)}><option value="" disabled>Select exam</option>{exams.map(e => <option key={e.id} value={e.id}>{e.name} · {e.termName}</option>)}</select>
            </label>
            <label className="field"><span>First Exam Day</span><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}/></label>
            <label className="field"><span>Shift <i>*</i></span><select required value={shiftId} onChange={e => setShiftId(e.target.value)}><option value="" disabled>Select shift</option>{shifts.filter(shift => shift.status === "Active").map(shift => <option key={shift.id} value={shift.id}>{shift.name} · {shift.startTime}–{shift.endTime}</option>)}</select></label>
        </div>
        <div className="field"><span>Sessions per day</span>
            <div className="gen-sessions">
                {sessions.map((s, i) => <div className="gen-session" key={i}>
                    <b>Paper {i + 1}</b>
                    <input type="time" value={s.start} onChange={e => setSession(i, { start: e.target.value })}/>
                    <span>to</span>
                    <input type="time" value={s.end} onChange={e => setSession(i, { end: e.target.value })}/>
                    {sessions.length > 1 && <button type="button" className="gen-session-remove" title={`Remove Paper ${i + 1}`} aria-label={`Remove Paper ${i + 1}`} onClick={() => setSessions(sessions.filter((_, n) => n !== i))}>&times;</button>}
                </div>)}
                {sessions.length < 4 && <div><button type="button" className="btn btn-light btn-sm" onClick={addSession}>Add session</button></div>}
            </div>
            {sessionProblem && <p className="form-error" style={{ marginTop: 8 }}>{sessionProblem}</p>}
        </div>
        <div className="field"><span>Exam week days</span>
            <div className="gen-check-list">{WEEK.map(d => <label key={d}><input type="checkbox" checked={days.has(d)} onChange={() => setDays(flip(days, d))}/> {d}</label>)}</div>
        </div>
        <div className="field"><span>{selectedShift?.name || "Shift"} classes ({picked.size})</span>
            <div className="gen-check-list">{yearClasses.map(c => <label key={c.id}><input type="checkbox" checked={picked.has(c.id)} onChange={() => setPicked(flip(picked, c.id))}/> {c.level} · {c.name} <small>({papersOf(c.id)} papers)</small></label>)}</div>
        </div>
        <div className="gen-check-list" style={{ marginTop: 12 }}>
            <label><input type="checkbox" checked={sameTime} onChange={e => setSameTime(e.target.checked)}/> Classes of the same grade sit the same paper at the same time</label>
        </div>
        <p className="gen-summary"><b>{selectedShift?.name || "Select a shift"}</b> · up to <b>{most}</b> papers per class · <b>{sessions.length}</b> per day · about <b>{daysNeeded}</b> exam days
            {exam && <> · the exam is set for <b>{exam.startDate}</b> to <b>{exam.endDate}</b>; the end date moves if more days are needed.</>}</p>
    </Modal>;
}
