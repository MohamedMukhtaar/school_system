import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import Icon from "../components/Icon";
import PageHead from "../components/PageHead";
import axiosInstance from "../utils/axios";

type Question = { id: string; question: string; type: "multiple_choice" | "true_false"; options: string[]; correct_answer: string; marks: number };
type Paper = { id: string; title: string; exam?: string; class?: string; subject?: string; teacher?: string; total_marks: number; pass_marks: number; attempts?: number; questions?: Question[]; status?: string };
const blank = () => ({ question: "", type: "multiple_choice", options: "", correct_answer: "", marks: "1" });
const nice = (text?: string) => (text || "").replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
const errorOf = (error: any) => error?.errors?.[Object.keys(error?.errors || {})[0]]?.[0] || error?.message || "Could not save the question.";

/** Full-page question builder so teachers can work without a constrained modal. */
export default function OnlineExamQuestions() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [paper, setPaper] = useState<Paper | null>(null);
    const [form, setForm] = useState(blank);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = (await axiosInstance.get("/school/online-exams/manage")).data?.data;
            const found = (data?.papers || []).find((item: Paper) => item.id === id) || null;
            setPaper(found);
            if (!found) toast.error("This online exam is not available.");
        } catch (error) { toast.error(errorOf(error)); }
        finally { setLoading(false); }
    }, [id]);
    useEffect(() => { void load(); }, [load]);
    const options = useMemo(() => form.type === "true_false" ? ["True", "False"] : form.options.split(/\r?\n/).map(item => item.trim()).filter(Boolean), [form]);
    const add = async (event: FormEvent) => {
        event.preventDefault(); if (!paper) return; setSaving(true);
        try { await axiosInstance.post(`/school/online-exams/${paper.id}/questions`, { ...form, options, marks: Number(form.marks) }); toast.success("Question added"); setForm(blank()); await load(); }
        catch (error) { toast.error(errorOf(error)); } finally { setSaving(false); }
    };
    const remove = async (question: Question) => {
        if (!paper || !window.confirm("Remove this question?")) return; setSaving(true);
        try { await axiosInstance.delete(`/school/online-exams/${paper.id}/questions/${question.id}`); toast.success("Question removed"); await load(); }
        catch (error) { toast.error(errorOf(error)); } finally { setSaving(false); }
    };
    if (loading) return <div className="page-loading">Loading online exam…</div>;
    if (!paper) return <div className="operations-page"><PageHead title="Online Exam" description="This paper was not found."/><button className="btn btn-secondary" onClick={() => navigate("/exams/online")}>Back to Online Exams</button></div>;
    const locked = !!paper.attempts;
    return <div className="operations-page online-builder-page online-questions-page">
        <PageHead title={`Questions · ${paper.title}`} description={`${paper.exam} · ${paper.class} · ${paper.subject}`}><button className="btn btn-secondary" onClick={() => navigate("/exams/online")}><Icon name="arrowLeft" size={16}/> Back to Online Exams</button></PageHead>
        <section className="panel online-paper-overview"><div><span className={`status-pill ${paper.status === "published" ? "success" : "pending"}`}><i/> {nice(paper.status)}</span><h2>{paper.title}</h2><p>{paper.teacher} · {paper.questions?.length || 0} questions · {paper.total_marks} total marks · pass {paper.pass_marks}</p></div><div className="online-overview-icon"><Icon name="book" size={24}/></div></section>
        <div className="online-builder-layout">
            <section className="panel online-question-panel"><header><div><h2>Question List</h2><p>Students will see questions in this order.</p></div><b>{paper.questions?.length || 0} questions</b></header><div className="online-question-list">{paper.questions?.map((item, index) => <article key={item.id}><div><b>{index + 1}. {item.question}</b><small>{nice(item.type)} · {item.marks} mark(s) · Correct answer: {item.correct_answer}</small></div>{!locked && <button className="icon-danger" title="Remove question" onClick={() => void remove(item)} disabled={saving}><Icon name="delete" size={16}/></button>}</article>)}{!paper.questions?.length && <p className="empty-state">No questions added yet.</p>}</div></section>
            <section className="panel online-add-question"><header><h2>{locked ? "Questions Locked" : "Add Question"}</h2><p>{locked ? "A student has started this paper, so questions cannot be changed." : "Objective questions are marked automatically when students submit."}</p></header>{!locked && <form className="online-question-form" onSubmit={add}><label className="field"><span>Question <i>*</i></span><textarea required placeholder="Type the question students answer" value={form.question} onChange={event => setForm(current => ({ ...current, question: event.target.value }))}/></label><div className="online-question-pair"><label className="field"><span>Question Type</span><select value={form.type} onChange={event => setForm(current => ({ ...current, type: event.target.value as "multiple_choice" | "true_false", options: "", correct_answer: "" }))}><option value="multiple_choice">Multiple choice</option><option value="true_false">True / False</option></select></label><label className="field"><span>Marks <i>*</i></span><input required min="0.01" step="0.01" type="number" value={form.marks} onChange={event => setForm(current => ({ ...current, marks: event.target.value }))}/></label></div>{form.type === "multiple_choice" ? <label className="field"><span>Answer Options <i>*</i></span><textarea required placeholder={"One option per line\nExample: 2\n3\n4\n5"} value={form.options} onChange={event => setForm(current => ({ ...current, options: event.target.value }))}/><small>At least two options. Put each option on its own line.</small></label> : <p className="field-hint">Students will choose <b>True</b> or <b>False</b>.</p>}<label className="field"><span>Correct Answer <i>*</i></span><input required list="online-options" placeholder="Must exactly match one listed option" value={form.correct_answer} onChange={event => setForm(current => ({ ...current, correct_answer: event.target.value }))}/><datalist id="online-options">{options.map(option => <option key={option} value={option}/>)}</datalist></label><footer><button className="btn btn-primary" disabled={saving}><Icon name="plus" size={16}/>{saving ? "Adding…" : "Add Question"}</button></footer></form>}</section>
        </div>
    </div>;
}
