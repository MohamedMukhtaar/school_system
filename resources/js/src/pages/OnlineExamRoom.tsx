import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import Icon from "../components/Icon";
import Modal from "../components/Modal";
import axiosInstance from "../utils/axios";

type Question = { id: string; question: string; options: string[]; marks: number };
type Attempt = { id: string; status: string; started_at?: string; score: number; total_marks: number; percentage: number; passed?: boolean; show_result?: boolean };
type Paper = { id: string; title: string; exam?: string; subject?: string; instructions?: string; closes_at?: string; duration_minutes: number; total_marks: number; pass_marks: number; show_result?: boolean };
type Session = { paper: Paper; attempt: Attempt; questions: Question[]; answers: { question_id: number; answer: string }[] };

const errorOf = (error: any) => error?.errors?.[Object.keys(error?.errors || {})[0]]?.[0] || error?.message || "Could not complete this action.";
const clock = (seconds: number | null) => seconds === null ? "" : `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

/** Distraction-free student examination room. It deliberately has no AppShell/sidebar. */
export default function OnlineExamRoom() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [session, setSession] = useState<Session | null>(null);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [remaining, setRemaining] = useState<number | null>(null);
    const [index, setIndex] = useState(0);
    const [busy, setBusy] = useState(false);
    const [promptSubmit, setPromptSubmit] = useState(false);
    const [result, setResult] = useState<Attempt | null>(null);

    useEffect(() => { void (async () => {
        if (!id) { navigate("/student/online-exams", { replace: true }); return; }
        try {
            const data = (await axiosInstance.post(`/school/student/online-exams/${id}/start`)).data?.data as Session;
            setSession(data);
            setAnswers(Object.fromEntries((data.answers || []).map(answer => [String(answer.question_id), answer.answer || ""])));
        } catch (error) {
            toast.error(errorOf(error));
            navigate("/student/online-exams", { replace: true });
        }
    })(); }, [id, navigate]);

    useEffect(() => {
        if (!session?.attempt.started_at) { setRemaining(null); return; }
        const startedAt = Date.parse(session.attempt.started_at);
        if (Number.isNaN(startedAt)) { setRemaining(null); return; }
        const durationDeadline = startedAt + session.paper.duration_minutes * 60_000;
        const closingDeadline = session.paper.closes_at ? Date.parse(session.paper.closes_at) : Number.NaN;
        const deadline = Number.isNaN(closingDeadline) ? durationDeadline : Math.min(durationDeadline, closingDeadline);
        const update = () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
        update();
        const timer = window.setInterval(update, 1000);
        return () => window.clearInterval(timer);
    }, [session]);

    if (!session) return <main className="online-exam-blank"><div className="online-exam-loading"><Icon name="book" size={25}/><b>Preparing your exam…</b><span>Please wait while we securely load your paper.</span></div></main>;

    const question = session.questions[index];
    const timeEnded = remaining === 0;
    const isLast = index === session.questions.length - 1;
    const answered = session.questions.filter(item => !!answers[item.id]).length;
    const payload = () => ({ answers: session.questions.map(item => ({ question_id: Number(item.id), answer: answers[item.id] || "" })) });
    const save = async (quiet = false) => {
        setBusy(true);
        try {
            await axiosInstance.put(`/school/student/online-exams/${session.paper.id}/answers`, payload());
            if (!quiet) toast.success("Answers saved.");
        } catch (error) { toast.error(errorOf(error)); }
        finally { setBusy(false); }
    };
    const chooseAnswer = (questionId: string, answer: string) => {
        setAnswers(current => ({ ...current, [questionId]: answer }));
        if (!timeEnded) {
            void axiosInstance.put(`/school/student/online-exams/${session.paper.id}/answers`, { answers: [{ question_id: Number(questionId), answer }] })
                .catch(() => toast.error("That answer could not be saved. Please use Save Answers before submitting."));
        }
    };
    const submit = async () => {
        setPromptSubmit(false);
        setBusy(true);
        try {
            const attempt = (await axiosInstance.post(`/school/student/online-exams/${session.paper.id}/submit`, payload())).data?.data as Attempt;
            setResult(attempt);
        } catch (error) { toast.error(errorOf(error)); }
        finally { setBusy(false); }
    };
    const leave = () => navigate("/student/online-exams");
    const resultVisible = result?.show_result ?? session.paper.show_result;

    return <main className="online-exam-blank">
        <header className="online-exam-room-header">
            <div className="online-exam-room-brand"><span><Icon name="school" size={20}/></span><div><b>Al Masal School</b><small>Online Examination</small></div></div>
            <div className="online-exam-room-meta"><span>{session.paper.subject}</span><span className={`exam-timer ${remaining !== null && remaining < 300 ? "danger" : ""}`}><Icon name="clock" size={17}/>{timeEnded ? "Time ended" : `${clock(remaining)} remaining`}</span></div>
        </header>
        <section className="online-exam-room-shell">
            <div className="online-exam-room-title"><div><p>{session.paper.exam}</p><h1>{session.paper.title}</h1><span>{session.questions.length} questions · {session.paper.total_marks} total marks</span></div><div className="online-room-progress"><b>{answered} / {session.questions.length}</b><small>answered</small></div></div>
            <section className="online-room-instructions"><Icon name="alert" size={17}/><div><b>Instructions</b><p>{session.paper.instructions || "Answer one question at a time. Answers are saved automatically; use Back and Next to review before submitting."}</p></div></section>
            {timeEnded && <section className="online-expiry-notice"><Icon name="alert" size={18}/><div><b>Time has ended.</b><span>Your saved answers are protected. Submit them now; answers cannot be changed after the deadline.</span></div></section>}
            <div className="online-question-progress"><b>Question {index + 1} of {session.questions.length}</b><span>{answered} of {session.questions.length} answered</span></div>
            <div className="online-progress-dots" aria-label={`Question ${index + 1} of ${session.questions.length}`}>{session.questions.map((item, itemIndex) => <button key={item.id} type="button" onClick={() => setIndex(itemIndex)} className={`${itemIndex === index ? "current" : ""} ${answers[item.id] ? "answered" : ""}`} aria-label={`Go to question ${itemIndex + 1}`}>{itemIndex + 1}</button>)}</div>
            {question && <section className="online-room-question" key={question.id}><div className="question-heading"><b>{question.question}</b><span>{question.marks} mark(s)</span></div><div className="answer-options">{question.options.map(option => <label key={option} className={answers[question.id] === option ? "selected" : ""}><input type="radio" name={`question-${question.id}`} checked={answers[question.id] === option} disabled={timeEnded || !!result} onChange={() => chooseAnswer(question.id, option)}/><span>{option}</span></label>)}</div></section>}
            <footer className="online-room-actions">
                <button className="btn btn-secondary" onClick={() => setIndex(current => Math.max(0, current - 1))} disabled={busy || index === 0 || !!result}><Icon name="arrowLeft" size={16}/> Back</button>
                {!isLast && <button className="btn btn-secondary" onClick={() => setIndex(current => Math.min(session.questions.length - 1, current + 1))} disabled={busy || timeEnded || !!result}>Next Question <Icon name="chevron" size={16}/></button>}
                <button className="btn btn-secondary" onClick={() => void save()} disabled={busy || timeEnded || !!result}><Icon name="download" size={16}/> Save Answers</button>
                <button className="btn btn-primary" onClick={() => setPromptSubmit(true)} disabled={busy || !!result}><Icon name="check" size={16}/>{timeEnded ? "Submit Saved Answers" : "Submit Online Exam"}</button>
                <button className="text-button" onClick={leave} disabled={busy || !!result}>Finish later</button>
            </footer>
        </section>

        <Modal open={promptSubmit} title="Submit online exam?" subtitle="Check your answers before you confirm." onClose={() => !busy && setPromptSubmit(false)} footer={<><button className="btn btn-secondary" onClick={() => setPromptSubmit(false)} disabled={busy}>Review answers</button><button className="btn btn-primary" onClick={() => void submit()} disabled={busy}><Icon name="check" size={16}/>{busy ? "Submitting…" : "Submit now"}</button></>}>
            <div className="online-submit-confirm"><span><Icon name="award" size={24}/></span><div><b>{answered} of {session.questions.length} questions answered</b><p>{timeEnded ? "Time is over, so only the answers already saved will be submitted." : "After submission, answers cannot be changed."}</p></div></div>
        </Modal>
        <Modal open={!!result} title={resultVisible ? (result?.passed ? "Excellent work!" : "Exam submitted") : "Exam submitted"} subtitle={resultVisible ? "Your online examination result is ready." : "Your answers have been safely recorded."} onClose={() => navigate("/student/online-exams?tab=results")} footer={<button className="btn btn-primary" onClick={() => navigate("/student/online-exams?tab=results")}>Back to My Results</button>}>
            <div className="online-result-modal">
                <span className={resultVisible && result?.passed ? "pass" : "complete"}><Icon name={resultVisible && result?.passed ? "award" : "check"} size={30}/></span>
                {resultVisible ? <><strong>{result?.score} / {result?.total_marks}</strong><b>{result?.percentage}% · {result?.passed ? "Passed" : "Not passed"}</b><p>{result?.passed ? "Your score has been recorded successfully." : "Your score has been recorded. Review the subject material and keep improving."}</p></> : <><strong>Submission complete</strong><p>Your teacher has chosen to release the result later. Your answers are safely recorded.</p></>}
            </div>
        </Modal>
    </main>;
}
