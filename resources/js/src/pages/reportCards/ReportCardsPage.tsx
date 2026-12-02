/* Report Cards (table report_cards): built per class and term from the exam marks, then remarks are added and the cards published. */
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import SearchSelect from "../../components/SearchSelect";
import DataTable, { sheetFromColumns } from "../../components/DataTable";
import axiosInstance from "../../utils/axios";
import { apiError, attempt, useRemote } from "../../lib/remote";
import { reportCards, terms } from "../../lib/remoteCollections";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import { ACADEMIC_YEAR, useCollection, useSubjects } from "../../lib/schoolData";
import { reportCardColumns } from "./columns";
import { printReportCards } from "./printCard";
import RemarksModal from "./RemarksModal";
import { ReportCard, STATUSES } from "./shared";

export default function ReportCardsPage() {
    const cards = useRemote(reportCards) as ReportCard[];
    const termRows = useRemote(terms);
    const [classes] = useCollection("classes");
    const [students] = useCollection("students");
    const [exams] = useCollection("exams");
    const [results] = useCollection("results");
    const subjects = useSubjects();

    const yearTerms = termRows.filter(t => t.academicYear === ACADEMIC_YEAR);
    const [termId, setTermId] = useState(() => (yearTerms.find(t => t.isCurrent === "Yes") || yearTerms[0])?.id || "");
    const [classId, setClassId] = useState(classes[0]?.id || "");
    const [statusFilter, setStatusFilter] = useState("");
    const [editing, setEditing] = useState<ReportCard | null>(null);
    const [busy, setBusy] = useState(false);
    const term = yearTerms.find(t => t.id === termId) || yearTerms.find(t => t.isCurrent === "Yes") || yearTerms[0];
    const cls = classes.find(c => c.id === classId);
    const classApiId = (cls as { apiId?: number } | undefined)?.apiId;

    const rows = useMemo(() => cards.filter(c => (!term || c.termId === term.id) && (!classId || c.classId === classId) && (!statusFilter || c.status === statusFilter)), [cards, term, classId, statusFilter]);
    const columns = reportCardColumns(students, classes);
    const shown = useRef<ReportCard[]>(rows);
    const studentName = (id: string) => students.find(s => s.id === id)?.name || id;
    const print = (list: ReportCard[]) => {
        if (!list.length) { toast.error("No report cards to print for this selection."); return; }
        printReportCards(list, { students, classes, exams, results, subjects }, `Report Cards ${cls?.name || ""} ${term?.name || ""}`);
    };
    const exportView = (format: ExportFormat) => exportSheet(format, `Report Cards ${cls?.name || ""} ${term?.name || ""}`, sheetFromColumns(columns, shown.current), `${shown.current.length} report cards`);

    /** Builds (or rebuilds) the cards of the chosen class and term from the marks; remarks and status are kept. */
    const build = async () => {
        if (!classApiId || !term || busy) { if (!term) toast.error("Choose a term."); return; }
        setBusy(true);
        try {
            const response = await axiosInstance.post("/school/report-cards/generate", { class_id: classApiId, term_id: Number(term.id) });
            await reportCards.load(true);
            toast.success(response.data?.message || "Report cards built");
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };
    const save = async (card: ReportCard) => {
        setBusy(true);
        const ok = await attempt(() => reportCards.update(card), "Report card saved");
        setBusy(false);
        if (ok) setEditing(null);
    };
    const publishAll = async (status: string) => {
        const list = rows.filter(r => r.status !== status);
        if (!list.length) return;
        setBusy(true);
        await attempt(async () => { for (const card of list) await reportCards.update({ ...card, status }); }, `${list.length} report cards ${status === "Published" ? "published" : "moved to draft"}`);
        setBusy(false);
    };

    return <div className="operations-page results-page">
        <PageHead title="Report Cards" description="Term report cards built from every exam of the term: totals, average, GPA, grade, position and remarks." onExport={exportView} onRefresh={() => void reportCards.load(true)}>
            <button className="btn btn-secondary" onClick={() => print(rows)}><Icon name="printer" size={16}/> Print Cards</button>
            <button className="btn btn-primary" onClick={() => void build()} disabled={busy || !cls}><Icon name="refresh" size={16}/> {busy ? "Working…" : "Build Report Cards"}</button>
        </PageHead>
        <ModuleTabs group="exams"/>
        <section className="panel filter-card no-print">
            <div className="field"><span>Term</span><SearchSelect value={term?.id || ""} onChange={setTermId} choices={yearTerms.map(t => ({ value: t.id, label: `${t.name} · ${t.academicYear}` }))} placeholder="Select term"/></div>
            <div className="field"><span>Class</span><SearchSelect value={classId} onChange={setClassId} choices={classes.map(c => ({ value: c.id, label: c.name }))} placeholder="Select class"/></div>
            <label>Status<select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="">All</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
            <div className="filter-meta"><span>Cards <b>{rows.length}</b></span><span>Published <b>{rows.filter(r => r.status === "Published").length}</b></span></div>
            <button className="btn btn-light" disabled={busy || !rows.length} onClick={() => void publishAll("Published")}><Icon name="check" size={15}/> Publish All</button>
        </section>
        <DataTable rows={rows} columns={columns} viewRef={shown} title="Report Cards" selectable={false} initialSort={{ key: "position", dir: "asc" }}
            emptyText={`No report cards for ${cls?.name || "this class"} in ${term?.name || "this term"} yet. Enter the exam marks, then press Build Report Cards.`}
            actions={r => <>
                <button title="Edit remarks" onClick={() => setEditing(r)}><Icon name="edit" size={15}/></button>
                <button title="Print" onClick={() => print([r])}><Icon name="printer" size={15}/></button>
            </>}/>
        <RemarksModal card={editing} studentName={editing ? studentName(editing.studentId) : ""} busy={busy} onClose={() => setEditing(null)} onSave={card => void save(card)}/>
    </div>;
}

