import { FormEvent, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import Icon from "../components/Icon";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import DataTable, { Column } from "../components/DataTable";
import ExportMenu from "../components/ExportMenu";
import ImportModal, { ImportField } from "../components/ImportModal";
import { KpiRow } from "../components/Charts";
import { ExportFormat, exportSheet, Sheet } from "../lib/spreadsheet";
import { ACADEMIC_YEAR, buildTimetable, collectionApi, DAYS, PERIODS, SchoolClass, Slot, SUBJECT_ROOMS, SUBJECTS, Teacher, useCollection, useSubjects } from "../lib/schoolData";

type Mode = "class" | "teacher" | "master" | "workload";
const teachable = PERIODS.map((p, i) => ({ ...p, index: i })).filter(p => !p.isBreak);
const subjectTone = (subject: string) => { const i = SUBJECTS.indexOf(subject); return i >= 0 ? `subj-${i}` : `subj-${[...subject].reduce((a, c) => a + c.charCodeAt(0), 0) % 8}`; };
const periodIndex = (value: string) => {
    const v = value.trim().toLowerCase();
    const byLabel = PERIODS.findIndex(p => p.label.toLowerCase() === v || p.time.replace(/\s/g, "") === v.replace(/\s/g, ""));
    if (byLabel >= 0 && !PERIODS[byLabel].isBreak) return byLabel;
    const ordinal = Number(v.replace(/\D/g, ""));
    return ordinal >= 1 && ordinal <= teachable.length ? teachable[ordinal - 1].index : -1;
};

export const findConflicts = (slot: Slot, slots: Slot[], classes: SchoolClass[], teachers: Teacher[]) => {
    const same = slots.filter(s => s.id !== slot.id && s.day === slot.day && s.period === slot.period);
    const problems: string[] = [];
    const cls = (id: string) => classes.find(c => c.id === id)?.name || id;
    const clash = same.find(s => s.classId === slot.classId);
    if (clash) problems.push(`Class conflict: ${cls(slot.classId)} already has ${clash.subject} in this period.`);
    if (slot.teacherId) { const t = same.find(s => s.teacherId === slot.teacherId); if (t) problems.push(`Teacher conflict: ${teachers.find(x => x.id === slot.teacherId)?.name} is teaching ${cls(t.classId)} (${t.subject}).`); }
    if (slot.room) { const r = same.find(s => s.room === slot.room); if (r) problems.push(`Room conflict: ${slot.room} is used by ${cls(r.classId)} (${r.subject}).`); }
    return problems;
};

export default function Timetable() {
    const { pathname } = useLocation();
    return <TimetablePage key={pathname} pathname={pathname}/>;
}

function TimetablePage({ pathname }: { pathname: string }) {
    const [slots] = useCollection("timetable");
    const [classes] = useCollection("classes");
    const [teachers] = useCollection("teachers");
    const [subjectRows] = useCollection("subjects");
    const subjects = useSubjects();
    const api = collectionApi("timetable");
    const activeClasses = classes.filter(c => c.status === "Active");
    const activeTeachers = teachers.filter(t => t.status === "Active");
    const [mode, setMode] = useState<Mode>(pathname.includes("teacher") ? "teacher" : "class");
    const [classId, setClassId] = useState(activeClasses[0]?.id || "");
    const [teacherId, setTeacherId] = useState(activeTeachers[0]?.id || "");
    const [day, setDay] = useState(DAYS[0]);
    const [form, setForm] = useState<Slot | null>(null);
    const [isNew, setIsNew] = useState(true);
    const [importOpen, setImportOpen] = useState(false);
    const [regenerate, setRegenerate] = useState(false);

    const className = (id: string) => classes.find(c => c.id === id)?.name || id;
    const teacher = (id: string) => teachers.find(t => t.id === id);
    const rooms = useMemo(() => [...new Set([...classes.map(c => c.room), ...Object.values(SUBJECT_ROOMS), "Library", "Sports Field"])], [classes]);
    const shown = mode === "teacher" ? slots.filter(s => s.teacherId === teacherId) : slots.filter(s => s.classId === classId);
    const conflicts = form ? findConflicts(form, slots, classes, teachers) : [];
    const warnings: string[] = [];
    if (form?.teacherId) {
        const t = teacher(form.teacherId);
        const load = slots.filter(s => s.teacherId === form.teacherId && s.id !== form.id).length + 1;
        if (t && t.subject !== form.subject && form.type === "lesson") warnings.push(`${t.name}'s primary subject is ${t.subject}.`);
        if (t && load > t.maxPeriods) warnings.push(`${t.name} will have ${load} periods, above the weekly limit of ${t.maxPeriods}.`);
    }

    const openSlot = (slot?: Slot, preset?: Partial<Slot>) => {
        setIsNew(!slot);
        setForm(slot ? { ...slot } : { id: "", classId: mode === "teacher" ? activeClasses[0]?.id : classId, day: DAYS[0], period: teachable[0].index, subject: mode === "teacher" ? teacher(teacherId)?.subject || subjects[0] : subjects[0], teacherId: mode === "teacher" ? teacherId : "", room: "", type: "lesson", ...preset });
    };
    const save = (event: FormEvent) => {
        event.preventDefault();
        if (!form || conflicts.length) return;
        const slot = { ...form, room: form.room || SUBJECT_ROOMS[form.subject] || classes.find(c => c.id === form.classId)?.room || "", id: form.id || `${form.classId}-${form.day}-${form.period}-${Date.now().toString(36)}` };
        if (isNew) api.add(slot); else api.update(slot);
        toast.success(isNew ? "Period added — no conflicts found" : "Period updated");
        setForm(null);
    };
    const remove = () => { if (!form) return; api.remove(form.id); toast.success("Period removed"); setForm(null); };

    /* ------------------------------- Exports ------------------------------- */
    const gridSheet = (filter: (s: Slot) => boolean, describe: (s: Slot) => string): Sheet => ({
        headers: ["Period", "Time", ...DAYS],
        rows: PERIODS.map((p, i) => [p.label, p.time, ...DAYS.map(d => p.isBreak ? "Break" : (() => { const s = slots.find(x => filter(x) && x.day === d && x.period === i); return s ? describe(s) : "Free"; })())]),
    });
    const masterSheet = (): Sheet => ({
        headers: ["Class", ...teachable.map(p => `${p.label} (${p.time})`)],
        rows: activeClasses.map(c => [c.name, ...teachable.map(p => { const s = slots.find(x => x.classId === c.id && x.day === day && x.period === p.index); return s ? `${s.subject} — ${teacher(s.teacherId)?.name || "Unassigned"}` : "Free"; })]),
    });
    const exportView = (format: ExportFormat) => {
        if (mode === "class") exportSheet(format, `Class Timetable ${className(classId)}`, gridSheet(s => s.classId === classId, s => `${s.subject} — ${teacher(s.teacherId)?.name || "Unassigned"} (${s.room})`), `${className(classId)} · ${ACADEMIC_YEAR}`);
        else if (mode === "teacher") exportSheet(format, `Teacher Timetable ${teacher(teacherId)?.name}`, gridSheet(s => s.teacherId === teacherId, s => `${className(s.classId)} — ${s.subject} (${s.room})`), `${teacher(teacherId)?.name} · ${shown.length} periods / week`);
        else if (mode === "master") exportSheet(format, `Master Timetable ${day}`, masterSheet(), `All classes · ${day}`);
        else exportSheet(format, "Teacher Workload", { headers: ["Employee ID", "Teacher", "Subject", "Periods / Week", "Max Periods", "Classes", "Status"], rows: workload.map(w => [w.id, w.name, w.subject, w.periods, w.maxPeriods, w.classes, w.state]) });
    };
    const exportAllClasses = () => {
        exportSheet("xlsx", "All Class Timetables", {
            headers: ["Class", "Day", "Period", "Time", "Subject", "Teacher", "Room"],
            rows: activeClasses.flatMap(c => DAYS.flatMap(d => teachable.map(p => { const s = slots.find(x => x.classId === c.id && x.day === d && x.period === p.index); return [c.id, d, p.label, p.time, s?.subject || "", s ? teacher(s.teacherId)?.name || "" : "", s?.room || ""]; }))),
        });
    };

    /* ------------------------------- Workload ------------------------------ */
    const workload = activeTeachers.map(t => {
        const mine = slots.filter(s => s.teacherId === t.id);
        const state = mine.length > t.maxPeriods ? "Overloaded" : mine.length < t.maxPeriods * 0.5 ? "Under-utilised" : "Balanced";
        return { ...t, periods: mine.length, classes: [...new Set(mine.map(s => className(s.classId)))].join(", "), classCount: new Set(mine.map(s => s.classId)).size, free: DAYS.length * teachable.length - mine.length, state };
    });
    const workloadColumns: Column<typeof workload[number]>[] = [
        { key: "id", header: "Employee ID", render: w => <b className="record-id">{w.id}</b> },
        { key: "name", header: "Teacher" },
        { key: "subject", header: "Subject" },
        { key: "periods", header: "Periods / Week", render: w => <div className="capacity-cell"><span><b>{w.periods}</b> / {w.maxPeriods}</span><i><em className={w.periods > w.maxPeriods ? "over" : ""} style={{ width: `${Math.min(100, w.periods / w.maxPeriods * 100)}%` }}/></i></div> },
        { key: "classCount", header: "Classes" },
        { key: "free", header: "Free Periods" },
        { key: "state", header: "Status", render: w => <span className={`status-pill ${w.state === "Overloaded" ? "overdue" : w.state === "Balanced" ? "" : "pending"}`}><i/> {w.state}</span> },
    ];

    const importFields: ImportField[] = [
        { key: "classId", label: "Class", required: true, hint: "Class code or name" },
        { key: "day", label: "Day", required: true, options: DAYS },
        { key: "period", label: "Period", required: true, hint: "Period 1 – Period 6, or 1 – 6" },
        { key: "subject", label: "Subject", required: true, options: subjects },
        { key: "teacherId", label: "Teacher", hint: "Teacher ID or full name" },
        { key: "room", label: "Room" },
    ];

    const classSubjects = subjects.map(subject => ({ subject, count: slots.filter(s => s.classId === classId && s.subject === subject).length }));
    const scheduled = shown.length;
    const capacity = DAYS.length * teachable.length;

    return <div className="operations-page timetable-page">
        <PageHead title="Timetable Management" description="Plan weekly lessons for every class and teacher with automatic conflict validation." onPdf={() => exportView("pdf")} onExcel={() => exportView("xlsx")}>
            <button className="btn btn-secondary" onClick={() => setImportOpen(true)}><Icon name="upload" size={16}/> Import</button>
            <button className="btn btn-light" onClick={() => setRegenerate(true)}><Icon name="refresh" size={16}/> Auto Generate</button>
            <button className="btn btn-primary" onClick={() => openSlot()}><Icon name="plus" size={16}/> Add Period</button>
        </PageHead>
        <div className="school-tabs standalone-tabs">{([["class", "Class Timetable"], ["teacher", "Teacher Timetable"], ["master", "Daily Master View"], ["workload", "Teacher Workload"]] as [Mode, string][]).map(([key, label]) => <button key={key} className={mode === key ? "active" : ""} onClick={() => setMode(key)}>{label}</button>)}</div>

        {mode === "workload" ? <>
            <KpiRow items={[
                { label: "Active Teachers", value: workload.length, hint: "With timetable access" },
                { label: "Scheduled Periods", value: slots.length, hint: "Across all classes / week", tone: "blue" },
                { label: "Overloaded", value: workload.filter(w => w.state === "Overloaded").length, hint: "Above weekly maximum", tone: "violet" },
                { label: "Average Load", value: (slots.length / Math.max(1, workload.length)).toFixed(1), hint: "Periods per teacher", tone: "green" },
            ]}/>
            <DataTable rows={workload} columns={workloadColumns} title="Teacher Workload" selectable={false} initialSort={{ key: "periods", dir: "desc" }}/>
        </> : <>
            <section className="panel timetable-board">
                <div className="timetable-filter">
                    <div className="tt-selectors">
                        {mode === "class" && <label>Class<select value={classId} onChange={e => setClassId(e.target.value)}>{activeClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
                        {mode === "teacher" && <label>Teacher<select value={teacherId} onChange={e => setTeacherId(e.target.value)}>{activeTeachers.map(t => <option key={t.id} value={t.id}>{t.name} · {t.subject}</option>)}</select></label>}
                        {mode === "master" && <label>Day<select value={day} onChange={e => setDay(e.target.value)}>{DAYS.map(d => <option key={d}>{d}</option>)}</select></label>}
                        <span>Academic Year {ACADEMIC_YEAR} · Term 1{mode !== "master" && <> · <b>{scheduled}</b> of {capacity} periods scheduled</>}{mode === "class" && <> · Class teacher: <b>{teacher(classes.find(c => c.id === classId)?.classTeacher || "")?.name || "—"}</b></>}</span>
                    </div>
                    <div className="table-tools"><ExportMenu onExport={exportView}/>{mode === "master" && <button onClick={exportAllClasses}>All classes (.xlsx)</button>}</div>
                </div>
                <div className="timetable-scroll">
                    {mode === "master" ? <table className="master-table"><thead><tr><th>Class</th>{teachable.map(p => <th key={p.index}>{p.label}<small>{p.time}</small></th>)}</tr></thead>
                        <tbody>{activeClasses.map(c => <tr key={c.id}><th>{c.name}<small>{c.room}</small></th>{teachable.map(p => { const s = slots.find(x => x.classId === c.id && x.day === day && x.period === p.index); return <td key={p.index}>{s ? <button className={`period-card ${subjectTone(s.subject)}`} onClick={() => openSlot(s)}><b>{s.subject}</b><span>{teacher(s.teacherId)?.name || "Unassigned"}</span></button> : <button className="empty-period" onClick={() => openSlot(undefined, { classId: c.id, day, period: p.index })}>+ Add</button>}</td>; })}</tr>)}</tbody>
                    </table> : <table><thead><tr><th>Period</th>{DAYS.map(d => <th key={d}>{d}</th>)}</tr></thead>
                        <tbody>{PERIODS.map((p, i) => p.isBreak
                            ? <tr key={p.label} className="break-row"><th>{p.label}<small>{p.time}</small></th><td colSpan={DAYS.length}><div className="period-card break"><b>Break Time</b><span>All classes · {p.time}</span></div></td></tr>
                            : <tr key={p.label}><th>{p.label}<small>{p.time}</small></th>{DAYS.map(d => { const s = shown.find(x => x.day === d && x.period === i); return <td key={d}>{s ? <button className={`period-card ${s.type === "lesson" ? subjectTone(s.subject) : "non-teaching"}`} onClick={() => openSlot(s)}><b>{s.subject}</b><span>{mode === "class" ? teacher(s.teacherId)?.name || "Unassigned" : className(s.classId)}</span><small>{s.room}</small></button> : <button className="empty-period" onClick={() => openSlot(undefined, mode === "class" ? { classId, day: d, period: i } : { teacherId, day: d, period: i })}>+ Add</button>}</td>; })}</tr>)}</tbody>
                    </table>}
                </div>
            </section>
            {mode === "class" && <section className="panel subject-coverage"><div className="panel-heading"><div><h2>Weekly Subject Coverage</h2><p>Periods per subject for {className(classId)}</p></div></div><div className="chip-list">{classSubjects.map(c => <span key={c.subject} className={`chip ${subjectTone(c.subject)} ${c.count ? "" : "missing"}`}>{c.subject}<b>{c.count}</b></span>)}</div></section>}
            <div className="validation-key"><span><Icon name="check" size={12}/> Teacher conflicts</span><span><Icon name="check" size={12}/> Classroom conflicts</span><span><Icon name="check" size={12}/> Class conflicts</span><span><Icon name="check" size={12}/> Weekly load limits</span></div>
        </>}

        <Modal open={!!form} onClose={() => setForm(null)} title={isNew ? "Add Period" : "Edit Period"} subtitle="Conflicts are checked as you edit" size="wide"
            footer={<>{!isNew && <button className="btn btn-danger" style={{ marginRight: "auto" }} onClick={remove}><Icon name="delete" size={14}/> Remove</button>}<button className="btn btn-cancel" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" form="slot-form" disabled={conflicts.length > 0}>{isNew ? "Validate & Add" : "Save Changes"}</button></>}>
            {form && <form id="slot-form" className="form-grid clean-form" onSubmit={save}>
                <label className="field"><span>Period Type</span><select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as Slot["type"] })}><option value="lesson">Teaching Period</option><option value="non-teaching">Non-teaching (Assembly, Library, Sports)</option></select></label>
                <label className="field"><span>Class <i>*</i></span><select value={form.classId} onChange={e => setForm({ ...form, classId: e.target.value })}>{activeClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                <label className="field"><span>Day <i>*</i></span><select value={form.day} onChange={e => setForm({ ...form, day: e.target.value })}>{DAYS.map(d => <option key={d}>{d}</option>)}</select></label>
                <label className="field"><span>Period <i>*</i></span><select value={form.period} onChange={e => setForm({ ...form, period: Number(e.target.value) })}>{teachable.map(p => <option key={p.index} value={p.index}>{p.label} · {p.time}</option>)}</select></label>
                <label className="field"><span>Subject <i>*</i></span>{form.type === "lesson" ? <select value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value, teacherId: teachers.find(t => t.id === form.teacherId)?.subject === e.target.value ? form.teacherId : activeTeachers.find(t => t.subject === e.target.value)?.id || form.teacherId })}>{subjects.map(s => <option key={s}>{s}</option>)}</select> : <input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Assembly"/>}</label>
                <label className="field"><span>Teacher</span><select value={form.teacherId} onChange={e => setForm({ ...form, teacherId: e.target.value })}><option value="">Unassigned</option><optgroup label={`${form.subject} teachers`}>{activeTeachers.filter(t => t.subject === form.subject).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup><optgroup label="Other teachers">{activeTeachers.filter(t => t.subject !== form.subject).map(t => <option key={t.id} value={t.id}>{t.name} · {t.subject}</option>)}</optgroup></select></label>
                <label className="field full"><span>Room</span><select value={form.room} onChange={e => setForm({ ...form, room: e.target.value })}><option value="">Default ({SUBJECT_ROOMS[form.subject] || classes.find(c => c.id === form.classId)?.room})</option>{rooms.map(r => <option key={r}>{r}</option>)}</select></label>
                <div className="full slot-checks">
                    {conflicts.map(c => <div key={c} className="conflict-alert"><Icon name="alert" size={15}/> {c}</div>)}
                    {!conflicts.length && <div className="conflict-ok"><Icon name="check" size={15}/> No teacher, room or class conflicts for {form.day}, {PERIODS[form.period]?.label}.</div>}
                    {warnings.map(w => <div key={w} className="conflict-warn"><Icon name="alert" size={15}/> {w}</div>)}
                </div>
            </form>}
        </Modal>

        <Modal variant="confirm" open={regenerate} onClose={() => setRegenerate(false)} title="Auto-generate timetable" subtitle="This replaces all current periods with a new conflict-free weekly timetable for every active class, based on subject quotas and teacher availability."
            footer={<><button className="btn btn-cancel" onClick={() => setRegenerate(false)}>Cancel</button><button className="btn btn-primary" onClick={() => { const next = buildTimetable(classes, teachers, subjectRows); api.replaceAll(next); setRegenerate(false); toast.success(`Generated ${next.length} periods with no conflicts`); }}>Generate</button></>}><></></Modal>

        <ImportModal<Slot> open={importOpen} onClose={() => setImportOpen(false)} title="Timetable" fields={importFields}
            existingIds={new Set(slots.map(s => `${s.classId}|${s.day}|${s.period}`))}
            build={v => {
                const cls = classes.find(c => c.id.toLowerCase() === v.classId.toLowerCase() || c.name.toLowerCase() === v.classId.toLowerCase());
                const period = periodIndex(v.period);
                const t = v.teacherId ? teachers.find(x => x.id.toLowerCase() === v.teacherId.toLowerCase() || x.name.toLowerCase() === v.teacherId.toLowerCase()) : undefined;
                const errors = [!cls && `Class "${v.classId}" does not exist`, period < 0 && `Period "${v.period}" is not valid`, v.teacherId && !t && `Teacher "${v.teacherId}" does not exist`].filter(Boolean) as string[];
                if (errors.length || !cls) return { errors };
                const slot: Slot = { id: `${cls.id}|${v.day}|${period}`, classId: cls.id, day: v.day, period, subject: v.subject, teacherId: t?.id || "", room: v.room || SUBJECT_ROOMS[v.subject] || cls.room, type: "lesson" };
                // the imported period replaces whatever the class had in that cell
                const others = slots.filter(s => !(s.classId === cls.id && s.day === v.day && s.period === period));
                const problems = findConflicts(slot, others, classes, teachers);
                return problems.length ? { errors: problems } : { row: slot, errors: [] };
            }}
            onImport={rows => {
                const cells = new Set(rows.map(r => r.id));
                const kept = slots.filter(s => !cells.has(`${s.classId}|${s.day}|${s.period}`));
                const replaced = slots.length - kept.length;
                api.replaceAll([...kept, ...rows]);
                return { created: rows.length - replaced, updated: replaced };
            }}
            sampleRows={[[activeClasses[0]?.id || "G6A", DAYS[0], "Period 1", "Mathematics", activeTeachers[0]?.name || "", ""]]}/>
    </div>;
}
