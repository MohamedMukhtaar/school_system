import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import DatePicker from "../components/DatePicker";
import Icon from "../components/Icon";
import PageHead from "../components/PageHead";
import axiosInstance from "../utils/axios";

type Paper = {
    id: string;
    title: string;
    exam?: string;
    class?: string;
    subject?: string;
    teacher?: string;
    instructions?: string;
    opens_at?: string;
    closes_at?: string;
    duration_minutes: number;
    total_marks: number;
    pass_marks: number;
    status?: string;
    show_result?: boolean;
};
type Form = { title: string; instructions: string; opens_date: string; opens_time: string; closes_date: string; closes_time: string; duration_minutes: string; pass_marks: string; show_result: boolean };

const errorOf = (error: any) => error?.errors?.[Object.keys(error?.errors || {})[0]]?.[0] || error?.message || "Could not update the online exam.";
const dateTimeValue = (date: string, time: string) => date ? `${date}T${time || "00:00"}` : null;
const splitDateTime = (value?: string) => {
    if (!value) return { date: "", time: "" };
    const [date, time = ""] = value.replace(" ", "T").split("T");
    return { date, time: time.slice(0, 5) };
};
const formFrom = (paper: Paper): Form => {
    const opens = splitDateTime(paper.opens_at);
    const closes = splitDateTime(paper.closes_at);
    return { title: paper.title, instructions: paper.instructions || "", opens_date: opens.date, opens_time: opens.time || "08:00", closes_date: closes.date, closes_time: closes.time || "16:00", duration_minutes: String(paper.duration_minutes), pass_marks: String(paper.pass_marks ?? 0), show_result: paper.show_result !== false };
};

/** Settings remain editable after publication; questions stay protected once an attempt exists. */
export default function OnlineExamEdit() {
    const navigate = useNavigate();
    const { id } = useParams();
    const [paper, setPaper] = useState<Paper | null>(null);
    const [form, setForm] = useState<Form | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => { void (async () => {
        try {
            const data = (await axiosInstance.get("/school/online-exams/manage")).data?.data;
            const found = (data?.papers || []).find((item: Paper) => String(item.id) === String(id));
            if (!found) {
                toast.error("This online exam is not available to edit.");
                navigate("/exams/online", { replace: true });
                return;
            }
            setPaper(found);
            setForm(formFrom(found));
        } catch (error) { toast.error(errorOf(error)); }
        finally { setLoading(false); }
    })(); }, [id, navigate]);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!form || !paper) return;
        setSaving(true);
        try {
            const response = await axiosInstance.patch(`/school/online-exams/${paper.id}`, {
                title: form.title.trim(), instructions: form.instructions.trim() || null,
                opens_at: dateTimeValue(form.opens_date, form.opens_time), closes_at: dateTimeValue(form.closes_date, form.closes_time),
                duration_minutes: Number(form.duration_minutes), pass_marks: Number(form.pass_marks || 0), show_result: form.show_result,
            });
            const updated = response.data?.data as Paper | undefined;
            if (updated) { setPaper(updated); setForm(formFrom(updated)); }
            toast.success("Online exam settings updated.");
        } catch (error) { toast.error(errorOf(error)); }
        finally { setSaving(false); }
    };

    if (loading || !paper || !form) return <div className="operations-page"><div className="panel page-loading">Loading online exam settings…</div></div>;

    return <div className="operations-page online-builder-page">
        <PageHead title="Edit Online Exam" description="Update the paper details, availability window and student result visibility.">
            <button className="btn btn-secondary" onClick={() => navigate("/exams/online")}><Icon name="arrowLeft" size={16}/> Back to Online Exams</button>
        </PageHead>
        <section className="panel online-builder-panel">
            <header className="online-builder-heading"><span><Icon name="edit" size={22}/></span><div><h2>Paper Settings</h2><p>Students see these changes immediately. Questions and their marks remain protected after a student starts the paper.</p></div></header>
            <div className="online-edit-context" aria-label="Paper assignment details">
                <div><small>School Examination</small><b>{paper.exam || "—"}</b></div><div><small>Class</small><b>{paper.class || "—"}</b></div><div><small>Subject</small><b>{paper.subject || "—"}</b></div><div><small>Teacher</small><b>{paper.teacher || "—"}</b></div>
            </div>
            <form className="online-builder-form" onSubmit={submit}>
                <label className="field field-span-2"><span>Paper Title <i>*</i></span><input required placeholder="e.g. Mathematics Online Quiz" value={form.title} onChange={event => setForm(current => current ? { ...current, title: event.target.value } : current)}/></label>
                <label className="field"><span>Time Limit (minutes) <i>*</i></span><input required min="1" max="600" type="number" placeholder="e.g. 30" value={form.duration_minutes} onChange={event => setForm(current => current ? { ...current, duration_minutes: event.target.value } : current)}/><small>Each student gets this time from the moment they start.</small></label>
                <label className="field"><span>Pass Marks</span><input required min="0" max={paper.total_marks} step="0.01" type="number" placeholder="e.g. 20" value={form.pass_marks} onChange={event => setForm(current => current ? { ...current, pass_marks: event.target.value } : current)}/><small>Maximum available: {paper.total_marks} marks.</small></label>
                <label className="field"><span>Opens At</span><div className="online-date-time"><DatePicker value={form.opens_date} onChange={value => setForm(current => current ? { ...current, opens_date: value } : current)} placeholder="Select opening date" ariaLabel="Online exam opening date"/><input type="time" value={form.opens_time} disabled={!form.opens_date} onChange={event => setForm(current => current ? { ...current, opens_time: event.target.value } : current)} aria-label="Online exam opening time"/></div><small>Clear the date to let students start as soon as it is published.</small></label>
                <label className="field"><span>Closes At</span><div className="online-date-time"><DatePicker value={form.closes_date} min={form.opens_date || undefined} onChange={value => setForm(current => current ? { ...current, closes_date: value } : current)} placeholder="Select closing date" ariaLabel="Online exam closing date"/><input type="time" value={form.closes_time} disabled={!form.closes_date} onChange={event => setForm(current => current ? { ...current, closes_time: event.target.value } : current)} aria-label="Online exam closing time"/></div><small>Students cannot start or change answers after this time.</small></label>
                <label className="field field-span-2"><span>Student Result Visibility</span><select value={form.show_result ? "yes" : "no"} onChange={event => setForm(current => current ? { ...current, show_result: event.target.value === "yes" } : current)}><option value="yes">Show score and result after submission</option><option value="no">Hide result until the teacher chooses to show it</option></select></label>
                <label className="field field-span-2"><span>Instructions</span><textarea placeholder="Example: Read every question carefully. Select one answer, then review before submitting." value={form.instructions} onChange={event => setForm(current => current ? { ...current, instructions: event.target.value } : current)}/></label>
                <footer className="online-builder-actions field-span-2"><button type="button" className="btn btn-secondary" onClick={() => navigate("/exams/online")}>Cancel</button><button className="btn btn-primary" disabled={saving}><Icon name="check" size={16}/>{saving ? "Saving…" : "Save Paper Settings"}</button></footer>
            </form>
        </section>
    </div>;
}
