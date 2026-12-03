import { FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import DataTable, { Column } from "../../components/DataTable";
import DatePicker from "../../components/DatePicker";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import PageHead from "../../components/PageHead";
import SearchSelect from "../../components/SearchSelect";
import axiosInstance from "../../utils/axios";
import { apiError } from "../../lib/remote";
import { formatDate, todayIso } from "../../lib/schoolData";
import "./TeacherLessonSetup.css";

type Assignment = { id: number; class: { id: number; name: string }; subject: { id: number; name: string } };
type Lesson = {
    id: string; title: string; date: string; class: { id: number; name: string }; subject: { id: number; name: string }; term?: string;
    start_from: string; end_at: string; objectives: string; homework: string; notes: string;
};
type LessonData = {
    teacher: { id: number; name: string };
    academic_year: { id: number; name: string };
    term: { id: number; name: string } | null;
    assignments: Assignment[];
    lessons: Lesson[];
};
type LessonForm = { assignmentId: string; title: string; date: string; startFrom: string; endAt: string; objectives: string; homework: string };

const blankForm = (): LessonForm => ({ assignmentId: "", title: "", date: todayIso(), startFrom: "", endAt: "", objectives: "", homework: "" });

/** Teacher Portal — daily lesson register for only the signed-in teacher's active assignments. */
export default function TeacherLessonSetup() {
    const [data, setData] = useState<LessonData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<Lesson | null>(null);
    const [removing, setRemoving] = useState<Lesson | null>(null);
    const [form, setForm] = useState<LessonForm>(blankForm);
    const [busy, setBusy] = useState(false);

    const load = async () => {
        setLoading(true);
        setError("");
        try {
            const response = await axiosInstance.get("/school/teacher/lessons");
            setData(response.data?.data || null);
        } catch (requestError) {
            setError(apiError(requestError));
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => { void load(); }, []);

    const assignments = data?.assignments || [];
    const lessons = data?.lessons || [];
    const thisWeek = useMemo(() => {
        const today = new Date(`${todayIso()}T00:00:00`);
        const start = new Date(today);
        start.setDate(today.getDate() - ((today.getDay() + 6) % 7));
        const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        return lessons.filter(lesson => lesson.date >= iso(start) && lesson.date <= iso(today)).length;
    }, [lessons]);
    const assignmentLabel = (id: string) => {
        const assignment = assignments.find(item => String(item.id) === id);
        return assignment ? `${assignment.class.name} · ${assignment.subject.name}` : "—";
    };
    const openCreate = () => {
        setEditing(null);
        setForm({ ...blankForm(), assignmentId: assignments.length === 1 ? String(assignments[0].id) : "" });
        setOpen(true);
    };
    const openEdit = (lesson: Lesson) => {
        const assignment = assignments.find(item => item.class.id === lesson.class.id && item.subject.id === lesson.subject.id);
        setEditing(lesson);
        setForm({ assignmentId: assignment ? String(assignment.id) : "", title: lesson.title, date: lesson.date || todayIso(), startFrom: lesson.start_from, endAt: lesson.end_at, objectives: lesson.objectives, homework: lesson.homework });
        setOpen(true);
    };
    const close = () => { if (!busy) setOpen(false); };
    const set = (key: keyof LessonForm, value: string) => setForm(current => ({ ...current, [key]: value }));
    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        if (!editing && !form.assignmentId) { toast.error("Choose one of your assigned classes and subjects."); return; }
        if (!form.title.trim() || !form.date || !form.startFrom.trim() || !form.endAt.trim()) { toast.error("Date, lesson title, start point, and end point are required."); return; }
        setBusy(true);
        try {
            const payload = {
                ...(editing ? {} : { assignment_id: Number(form.assignmentId) }),
                title: form.title.trim(), activity_date: form.date, start_from: form.startFrom.trim(), end_at: form.endAt.trim(),
                objectives: form.objectives.trim(), homework: form.homework.trim(),
            };
            const response = editing
                ? await axiosInstance.patch(`/school/teacher/lessons/${editing.id}`, payload)
                : await axiosInstance.post("/school/teacher/lessons", payload);
            const saved = response.data?.data as Lesson;
            setData(current => current ? {
                ...current,
                lessons: editing ? current.lessons.map(item => item.id === saved.id ? saved : item) : [saved, ...current.lessons],
            } : current);
            toast.success(response.data?.message || (editing ? "Lesson updated" : "Lesson recorded"));
            setOpen(false);
        } catch (requestError) {
            toast.error(apiError(requestError));
        } finally {
            setBusy(false);
        }
    };
    const remove = async () => {
        if (!removing || busy) return;
        setBusy(true);
        try {
            await axiosInstance.delete(`/school/teacher/lessons/${removing.id}`);
            setData(current => current ? { ...current, lessons: current.lessons.filter(item => item.id !== removing.id) } : current);
            toast.success("Lesson removed");
            setRemoving(null);
        } catch (requestError) {
            toast.error(apiError(requestError));
        } finally {
            setBusy(false);
        }
    };

    const columns: Column<Lesson>[] = [
        { key: "date", header: "Date", value: row => row.date, render: row => formatDate(row.date) },
        { key: "class", header: "Class", value: row => row.class.name, render: row => <b className="text-title">{row.class.name}</b> },
        { key: "subject", header: "Subject", value: row => row.subject.name },
        { key: "title", header: "Lesson", value: row => row.title, render: row => <div className="lesson-title-cell"><b>{row.title}</b>{row.objectives && <small>{row.objectives}</small>}</div> },
        { key: "start", header: "From", value: row => row.start_from, render: row => row.start_from || <span className="muted">—</span> },
        { key: "end", header: "To", value: row => row.end_at, render: row => row.end_at || <span className="muted">—</span> },
        { key: "homework", header: "Homework", value: row => row.homework, render: row => row.homework || <span className="muted">—</span> },
    ];

    return <div className="operations-page teacher-lessons-page">
        <PageHead title="Lesson Setup" description="Record each daily lesson: where you started, where you reached, objectives, and homework." onRefresh={() => void load()}>
            <button className="btn btn-primary" onClick={openCreate} disabled={!data?.term || !assignments.length}><Icon name="plus" size={16}/> Add Daily Lesson</button>
        </PageHead>
        {loading && <div className="panel teacher-link-warning"><h2>Loading Lesson Setup…</h2><p>Getting your current assignments and recorded lessons.</p></div>}
        {!loading && error && <div className="panel teacher-link-warning"><h2>Lesson Setup unavailable</h2><p>{error}</p><button className="btn btn-secondary" onClick={() => void load()}>Try again</button></div>}
        {!loading && !error && data && <>
            <section className="teacher-lesson-context panel">
                <div><span>Teacher</span><b>{data.teacher.name}</b></div>
                <div><span>Academic Year</span><b>{data.academic_year.name}</b></div>
                <div><span>Current Term</span><b>{data.term?.name || "Not configured"}</b></div>
                <div><span>Lessons This Week</span><b>{thisWeek}</b></div>
            </section>
            {!data.term && <div className="conflict-alert"><Icon name="alert" size={17}/><span>Configure a current term in Academics before recording daily lessons.</span></div>}
            {!assignments.length ? <div className="panel teacher-link-warning"><h2>No class and subject assignment</h2><p>An administrator must set your class and subject in Enrollments → Teacher Classes before you can record lessons.</p></div> : <>
                <section className="teacher-assignment-grid teacher-lesson-assignment-grid">
                    {assignments.map(assignment => {
                        const count = lessons.filter(lesson => lesson.class.id === assignment.class.id && lesson.subject.id === assignment.subject.id).length;
                        return <article className="panel teacher-assignment-card" key={assignment.id}><b>{assignment.class.name}</b><span>{assignment.subject.name}</span><small>{count} lesson{count === 1 ? "" : "s"} recorded this term</small></article>;
                    })}
                </section>
                <DataTable rows={lessons} columns={columns} title="Daily Lesson Register" selectable={false} initialSort={{ key: "date", dir: "desc" }} searchPlaceholder="Search lesson, class, subject or topic"
                    emptyText="No lesson has been recorded yet. Add the first daily lesson when you start teaching."
                    actions={lesson => <><button title="Edit lesson" onClick={() => openEdit(lesson)}><Icon name="edit" size={14}/></button><button className="danger" title="Remove lesson" onClick={() => setRemoving(lesson)}><Icon name="delete" size={14}/></button></>}/>
            </>}
        </>}
        <Modal open={open} onClose={close} size="wide" title={editing ? "Edit Daily Lesson" : "Add Daily Lesson"} subtitle={editing ? "Update the teaching progress for this lesson." : "Choose your assignment and save today's lesson progress."}
            footer={<><button type="button" className="btn btn-cancel" onClick={close} disabled={busy}>Cancel</button><button type="submit" className="btn btn-primary" form="teacher-lesson-form" disabled={busy}>{busy ? "Saving…" : editing ? "Save Changes" : "Record Lesson"}</button></>}>
            <form id="teacher-lesson-form" className="form-grid clean-form teacher-lesson-form" onSubmit={save}>
                <div className="field full"><span>Class & Subject <i>*</i></span><SearchSelect value={form.assignmentId} disabled={!!editing} onChange={value => set("assignmentId", value)} choices={assignments.map(assignment => ({ value: String(assignment.id), label: assignmentLabel(String(assignment.id)) }))} placeholder="Select my assignment"/>{editing && <small>This assignment cannot be changed after the lesson is saved.</small>}</div>
                <label className="field"><span>Lesson Date <i>*</i></span><DatePicker value={form.date} onChange={value => set("date", value)} ariaLabel="Lesson date"/></label>
                <label className="field"><span>Lesson Title <i>*</i></span><input value={form.title} onChange={event => set("title", event.target.value)} placeholder="e.g. Adding fractions with unlike denominators"/></label>
                <label className="field"><span>Started From <i>*</i></span><input value={form.startFrom} onChange={event => set("startFrom", event.target.value)} placeholder="e.g. Page 34, Exercise 2"/></label>
                <label className="field"><span>Reached / Ended At <i>*</i></span><input value={form.endAt} onChange={event => set("endAt", event.target.value)} placeholder="e.g. Page 36, Exercise 5"/></label>
                <label className="field full"><span>Learning Objectives</span><textarea rows={3} value={form.objectives} onChange={event => set("objectives", event.target.value)} placeholder="What should students understand or be able to do after this lesson?"/></label>
                <label className="field full"><span>Homework / Follow-up</span><textarea rows={3} value={form.homework} onChange={event => set("homework", event.target.value)} placeholder="e.g. Complete questions 1–8 on page 37"/></label>
            </form>
        </Modal>
        <Modal variant="confirm" open={!!removing} onClose={() => !busy && setRemoving(null)} title="Remove Daily Lesson" subtitle={removing ? `Remove “${removing.title}”? Lessons with student marks cannot be removed.` : ""}
            footer={<><button className="btn btn-cancel" disabled={busy} onClick={() => setRemoving(null)}>Cancel</button><button className="btn btn-delete-confirm" disabled={busy} onClick={() => void remove()}>{busy ? "Removing…" : "Remove Lesson"}</button></>}><></></Modal>
    </div>;
}
