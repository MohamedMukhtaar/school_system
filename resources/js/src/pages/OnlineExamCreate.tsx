import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import DatePicker from "../components/DatePicker";
import Icon from "../components/Icon";
import PageHead from "../components/PageHead";
import SearchSelect from "../components/SearchSelect";
import axiosInstance from "../utils/axios";

type Assignment = { id: number; teacher: string; class: string; subject: string; academic_year_id: number };
type ExamChoice = { id: number; name: string; academic_year_id: number; status: string };
type ManageData = { assignments: Assignment[]; exams: ExamChoice[] };
const blank = () => ({ exam_id: "", teacher_class_id: "", title: "", instructions: "", opens_date: "", opens_time: "08:00", closes_date: "", closes_time: "16:00", duration_minutes: "30", pass_marks: "", show_result: true });
const nice = (text?: string) => (text || "").replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
const errorOf = (error: any) => error?.errors?.[Object.keys(error?.errors || {})[0]]?.[0] || error?.message || "Could not create the online exam.";
const dateTimeValue = (date: string, time: string) => date ? `${date}T${time || "00:00"}` : null;

/** Full-page paper setup: large enough for the complete exam configuration. */
export default function OnlineExamCreate() {
    const navigate = useNavigate();
    const [data, setData] = useState<ManageData>({ assignments: [], exams: [] });
    const [form, setForm] = useState(blank);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => { void (async () => {
        try { setData((await axiosInstance.get("/school/online-exams/manage")).data?.data || { assignments: [], exams: [] }); }
        catch (error) { toast.error(errorOf(error)); }
        finally { setLoading(false); }
    })(); }, []);

    const exam = data.exams.find(item => String(item.id) === form.exam_id);
    const assignments = useMemo(() => data.assignments.filter(item => !exam || item.academic_year_id === exam.academic_year_id), [data.assignments, exam]);
    const submit = async (event: FormEvent) => {
        event.preventDefault(); setSaving(true);
        try {
            const response = await axiosInstance.post("/school/online-exams", {
                ...form, exam_id: Number(form.exam_id), teacher_class_id: Number(form.teacher_class_id), duration_minutes: Number(form.duration_minutes),
                pass_marks: form.pass_marks === "" ? null : Number(form.pass_marks),
                opens_at: dateTimeValue(form.opens_date, form.opens_time), closes_at: dateTimeValue(form.closes_date, form.closes_time),
            });
            const paperId = response.data?.data?.id;
            toast.success("Online exam draft created. Add questions to complete it.");
            navigate(paperId ? `/exams/online/${paperId}/questions` : "/exams/online");
        } catch (error) { toast.error(errorOf(error)); }
        finally { setSaving(false); }
    };

    return <div className="operations-page online-builder-page">
        <PageHead title="Create Online Exam" description="Set up the examination paper, access time and student result visibility.">
            <button className="btn btn-secondary" onClick={() => navigate("/exams/online")}><Icon name="arrowLeft" size={16}/> Back to Online Exams</button>
        </PageHead>
        <section className="panel online-builder-panel">
            <header className="online-builder-heading"><span><Icon name="book" size={22}/></span><div><h2>Paper Setup</h2><p>First choose the school examination and assigned class. You will add questions on the next page.</p></div></header>
            <form className="online-builder-form" onSubmit={submit}>
                <div className="field"><span>School Examination <i>*</i></span><SearchSelect disabled={loading} value={form.exam_id} onChange={exam_id => setForm(current => ({ ...current, exam_id, teacher_class_id: "" }))} choices={data.exams.map(item => ({ value: String(item.id), label: `${item.name} · ${nice(item.status)}` }))} placeholder="Select examination"/></div>
                <div className="field"><span>Teacher, Class & Subject <i>*</i></span><SearchSelect disabled={loading || !form.exam_id} value={form.teacher_class_id} onChange={teacher_class_id => setForm(current => ({ ...current, teacher_class_id }))} choices={assignments.map(item => ({ value: String(item.id), label: `${item.teacher} — ${item.class} · ${item.subject}` }))} placeholder={form.exam_id ? "Select assignment" : "Choose examination first"}/><small>Selecting an assignment keeps the paper restricted to that teacher, class and subject.</small></div>
                <label className="field field-span-2"><span>Paper Title <i>*</i></span><input required placeholder="e.g. Mathematics Online Quiz" value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))}/></label>
                <label className="field"><span>Time Limit (minutes) <i>*</i></span><input required min="1" max="600" type="number" placeholder="e.g. 30" value={form.duration_minutes} onChange={event => setForm(current => ({ ...current, duration_minutes: event.target.value }))}/><small>Each student gets this amount of time from Start.</small></label>
                <label className="field"><span>Pass Marks</span><input min="0" step="0.01" type="number" placeholder="Set after questions" value={form.pass_marks} onChange={event => setForm(current => ({ ...current, pass_marks: event.target.value }))}/><small>Must not be more than the total question marks.</small></label>
                <label className="field"><span>Opens At</span><div className="online-date-time"><DatePicker value={form.opens_date} onChange={value => setForm(current => ({ ...current, opens_date: value }))} placeholder="Select opening date" ariaLabel="Online exam opening date"/><input type="time" value={form.opens_time} disabled={!form.opens_date} onChange={event => setForm(current => ({ ...current, opens_time: event.target.value }))} aria-label="Online exam opening time"/></div><small>Leave the date blank to open immediately after publishing.</small></label>
                <label className="field"><span>Closes At</span><div className="online-date-time"><DatePicker value={form.closes_date} min={form.opens_date || undefined} onChange={value => setForm(current => ({ ...current, closes_date: value }))} placeholder="Select closing date" ariaLabel="Online exam closing date"/><input type="time" value={form.closes_time} disabled={!form.closes_date} onChange={event => setForm(current => ({ ...current, closes_time: event.target.value }))} aria-label="Online exam closing time"/></div><small>Students cannot start after this date and time.</small></label>
                <label className="field field-span-2"><span>Student Result Visibility</span><select value={form.show_result ? "yes" : "no"} onChange={event => setForm(current => ({ ...current, show_result: event.target.value === "yes" }))}><option value="yes">Show score and result after submission</option><option value="no">Hide result until the teacher chooses to show it</option></select></label>
                <label className="field field-span-2"><span>Instructions</span><textarea placeholder="Example: Read every question carefully. Select one answer for each question, save answers if needed, then submit before time ends." value={form.instructions} onChange={event => setForm(current => ({ ...current, instructions: event.target.value }))}/></label>
                <footer className="online-builder-actions field-span-2"><button type="button" className="btn btn-secondary" onClick={() => navigate("/exams/online")}>Cancel</button><button className="btn btn-primary" disabled={saving || loading || !form.exam_id || !form.teacher_class_id}><Icon name="check" size={16}/>{saving ? "Creating…" : "Create Draft & Add Questions"}</button></footer>
            </form>
        </section>
    </div>;
}
