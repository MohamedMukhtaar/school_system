import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import DataTable, { Column } from "../components/DataTable";
import Icon from "../components/Icon";
import ModuleTabs from "../components/ModuleTabs";
import PageHead from "../components/PageHead";
import axiosInstance from "../utils/axios";

type Mode = "manage" | "student";
type Assignment = { id: number; teacher: string; class: string; subject: string; academic_year_id: number };
type ExamChoice = { id: number; name: string; academic_year_id: number; status: string };
type Attempt = { id: string; status: string; started_at?: string; submitted_at?: string; score: number; total_marks: number; percentage: number; passed?: boolean; title?: string; exam?: string; subject?: string };
type Paper = { id: string; exam?: string; class?: string; subject?: string; teacher?: string; title: string; opens_at?: string; closes_at?: string; duration_minutes: number; total_marks: number; pass_marks: number; status?: string; questions?: unknown[]; attempts?: number; submitted_attempts?: number; question_count?: number; availability?: string; attempt?: Attempt | null };
type ManageData = { papers: Paper[]; assignments: Assignment[]; exams: ExamChoice[]; is_teacher: boolean };

const errorOf = (error: any) => error?.errors?.[Object.keys(error?.errors || {})[0]]?.[0] || error?.message || "Could not complete this action.";
const nice = (text?: string) => (text || "").replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
const dateTime = (value?: string, fallback = "Open immediately") => {
    if (!value) return fallback;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value.replace("T", " · ") : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(parsed);
};

/** Admin/teacher paper management and the student's two-tab exam dashboard. */
export default function OnlineExams({ mode }: { mode: Mode }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [manage, setManage] = useState<ManageData>({ papers: [], assignments: [], exams: [], is_teacher: false });
    const [papers, setPapers] = useState<Paper[]>([]);
    const [results, setResults] = useState<Attempt[]>([]);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            if (mode === "manage") {
                setManage((await axiosInstance.get("/school/online-exams/manage")).data?.data || { papers: [], assignments: [], exams: [], is_teacher: false });
            } else {
                const [examResponse, resultResponse] = await Promise.all([axiosInstance.get("/school/student/online-exams"), axiosInstance.get("/school/student/online-results")]);
                setPapers(examResponse.data?.data || []);
                setResults(resultResponse.data?.data || []);
            }
        } catch (error) { toast.error(errorOf(error)); }
        finally { setLoading(false); }
    }, [mode]);
    useEffect(() => { void load(); }, [load]);

    const statusAction = async (paper: Paper, action: "publish" | "close") => {
        setBusy(true);
        try {
            await axiosInstance.post(`/school/online-exams/${paper.id}/${action}`);
            toast.success(action === "publish" ? "Online exam published." : "Online exam closed.");
            await load();
        } catch (error) { toast.error(errorOf(error)); }
        finally { setBusy(false); }
    };

    if (mode === "student") return <StudentRoom loading={loading} papers={papers} results={results}/>;

    const columns: Column<Paper>[] = [
        { key: "title", header: "Online Exam", value: row => `${row.title} ${row.exam} ${row.subject}`, render: row => <><b>{row.title}</b><small>{row.exam} · {row.class} · {row.subject}</small></> },
        { key: "teacher", header: "Teacher" },
        { key: "window", header: "Open Window", value: row => `${row.opens_at || ""} ${row.closes_at || ""}`, render: row => <><b>{dateTime(row.opens_at)}</b><small>{row.closes_at ? `Closes ${dateTime(row.closes_at)}` : "No closing time"}</small></> },
        { key: "marks", header: "Questions / Marks", value: row => `${row.questions?.length || 0} ${row.total_marks}`, render: row => <>{row.questions?.length || 0} questions<small>{row.total_marks} marks · pass {row.pass_marks}</small></> },
        { key: "status", header: "Status", render: row => <span className={`status-pill ${row.status === "published" ? "success" : row.status === "closed" ? "danger" : "pending"}`}><i/> {nice(row.status)}</span> },
        { key: "attempts", header: "Attempts", align: "center", render: row => <>{row.submitted_attempts || 0}<small>of {row.attempts || 0} submitted</small></> },
    ];

    return <div className="operations-page online-exams-page">
        <PageHead title="Online Exams" description="Create objective online papers for a scheduled examination. Students can take only their own class paper."><button className="btn btn-primary" onClick={() => navigate("/exams/online/create")}><Icon name="plus" size={16}/> New Online Exam</button></PageHead>
        {!manage.is_teacher && <ModuleTabs group="exams"/>}
        <DataTable rows={manage.papers} columns={columns} title="Online examination papers" selectable={false} searchPlaceholder="Search paper, exam, class or subject" emptyText={loading ? "Loading online exams…" : "No online exam papers yet. Create a draft, add questions, then publish it."}
            actions={row => <div className="table-actions"><button title="Edit paper settings" onClick={() => navigate(`/exams/online/${row.id}/edit`)}><Icon name="edit" size={16}/></button><button title="Manage questions" onClick={() => navigate(`/exams/online/${row.id}/questions`)}><Icon name="book" size={16}/></button>{row.status === "draft" && <button title="Publish" onClick={() => void statusAction(row, "publish")} disabled={busy}><Icon name="upload" size={16}/></button>}{row.status === "published" && <button title="Close" onClick={() => void statusAction(row, "close")} disabled={busy}><Icon name="lock" size={16}/></button>}</div>}/>
    </div>;
}

function StudentRoom({ loading, papers, results }: { loading: boolean; papers: Paper[]; results: Attempt[] }) {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const activeTab = params.get("tab") === "results" ? "results" : "exams";
    const selectTab = (tab: "exams" | "results") => setParams(tab === "results" ? { tab: "results" } : {});
    const paperColumns: Column<Paper>[] = [
        { key: "title", header: "Online Exam", value: row => `${row.title} ${row.exam} ${row.subject}`, render: row => <><b>{row.title}</b><small>{row.exam} · {row.subject} · {row.class}</small></> },
        { key: "window", header: "Available", value: row => `${row.opens_at || ""} ${row.closes_at || ""}`, render: row => <><b>{dateTime(row.opens_at)}</b><small>{row.closes_at ? `Closes ${dateTime(row.closes_at)}` : "No closing time"}</small></> },
        { key: "time", header: "Time / Marks", render: row => <>{row.duration_minutes} minutes<small>{row.question_count} questions · {row.total_marks} marks</small></> },
        { key: "availability", header: "Status", render: row => <span className={`status-pill ${row.availability === "available" ? "success" : "pending"}`}><i/> {nice(row.availability)}</span> },
    ];
    const resultColumns: Column<Attempt>[] = [
        { key: "title", header: "Online Exam", render: row => <><b>{row.title}</b><small>{row.exam} · {row.subject}</small></> },
        { key: "score", header: "Score", render: row => <b>{row.score} / {row.total_marks}</b> },
        { key: "percentage", header: "Percentage", render: row => `${row.percentage}%` },
        { key: "passed", header: "Result", render: row => <span className={`status-pill ${row.passed ? "success" : "danger"}`}><i/> {row.passed ? "Passed" : "Not passed"}</span> },
        { key: "submitted_at", header: "Submitted", render: row => dateTime(row.submitted_at, "—") },
    ];

    return <div className="operations-page online-exams-page student-online-exams">
        <PageHead title="My Online Exams" description="Take papers published for your class and see results when your teacher allows them."/>
        <nav className="online-student-tabs" role="tablist" aria-label="Online exams">
            <button type="button" role="tab" aria-selected={activeTab === "exams"} className={activeTab === "exams" ? "active" : ""} onClick={() => selectTab("exams")}><Icon name="book" size={16}/> Available Exams <span>{papers.length}</span></button>
            <button type="button" role="tab" aria-selected={activeTab === "results"} className={activeTab === "results" ? "active" : ""} onClick={() => selectTab("results")}><Icon name="award" size={16}/> My Results <span>{results.length}</span></button>
        </nav>
        {activeTab === "exams" ? <DataTable rows={papers} columns={paperColumns} title="Available online exams" selectable={false} searchPlaceholder="Search subject or exam" emptyText={loading ? "Loading online exams…" : "There are no online exams for your class right now."} actions={row => row.availability === "available" ? <button className="btn btn-primary btn-sm" onClick={() => navigate(`/student/online-exams/${row.id}/take`)}><Icon name="edit" size={15}/> {row.attempt?.status === "in_progress" ? "Resume" : "Start"}</button> : null}/> : <DataTable rows={results} columns={resultColumns} title="My online results" selectable={false} searchPlaceholder="Search result" emptyText="No published online results yet."/>}
    </div>;
}
