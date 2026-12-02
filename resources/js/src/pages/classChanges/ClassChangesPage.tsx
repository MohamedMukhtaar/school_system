/* Academic Transfers: promotions, branch moves and same-year class transfers. */
import { useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import Modal from "../../components/Modal";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import axiosInstance from "../../utils/axios";
import { apiError, useRemote } from "../../lib/remote";
import { classChanges } from "../../lib/remoteCollections";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import { formatDate, useCollection } from "../../lib/schoolData";
import { ClassChange, reloadAfterMove } from "./shared";
import ChangeClassModal from "./ChangeClassModal";
import PromoteClassModal from "./PromoteClassModal";
import BranchTransferModal from "./BranchTransferModal";

export type TransferMode = "academic" | "branch" | "class";

const CONTENT: Record<TransferMode, { title: string; description: string; kind: ClassChange["type"]; button: string; empty: string }> = {
    academic: {
        title: "Academic Transfer", description: "Promote selected students to a new grade in the next academic year.", kind: "Academic Transfer", button: "Promote Class",
        empty: "No academic transfers yet. Use Promote Class when students move to their next grade.",
    },
    branch: {
        title: "Branch Transfer", description: "Move a student to another active branch and place them in its current academic year.", kind: "Branch Transfer", button: "Transfer Branch",
        empty: "No branch transfers yet. Choose Transfer Branch to move a student to another branch.",
    },
    class: {
        title: "Class Transfer", description: "Move one student to another class in the same academic year.", kind: "Class Transfer", button: "Transfer Class",
        empty: "No class transfers yet. Choose Transfer Class to move a student within this branch.",
    },
};

/** One workflow per tab, backed by the shared transfer audit trail. */
export default function ClassChangesPage({ mode = "class" }: { mode?: TransferMode }) {
    const content = CONTENT[mode];
    const rows = useRemote(classChanges) as unknown as ClassChange[];
    const [classes] = useCollection("classes");
    const [status, setStatus] = useState("");
    const [changing, setChanging] = useState(false);
    const [promoting, setPromoting] = useState(false);
    const [branching, setBranching] = useState(false);
    const [undoing, setUndoing] = useState<ClassChange | null>(null);
    const [busy, setBusy] = useState(false);
    const shown = useRef<ClassChange[]>(rows);
    const className = (id: string) => classes.find(item => item.id === id)?.name || id || "—";
    const list = rows.filter(row => row.type === content.kind && (!status || row.status === status));

    const placementColumns: Column<ClassChange>[] = mode === "branch"
        ? [
            { key: "fromBranch", header: "From Branch", value: row => row.fromBranch || "", render: row => row.fromBranch || <span className="muted">—</span> },
            { key: "toBranch", header: "To Branch", value: row => row.toBranch || "", render: row => row.toBranch || <span className="muted">—</span> },
            { key: "toClass", header: "Target Class", value: row => className(row.toClass), render: row => className(row.toClass) },
        ]
        : [
            { key: "fromClass", header: "From Class", value: row => `${className(row.fromClass)} ${row.fromYear}`, render: row => <span>{className(row.fromClass)} <small>{row.fromYear}</small></span> },
            { key: "toClass", header: mode === "academic" ? "Promoted To" : "To Class", value: row => `${className(row.toClass)} ${row.toYear}`, render: row => <span>{className(row.toClass)} <small>{row.toYear}</small></span> },
        ];
    const columns: Column<ClassChange>[] = [
        { key: "date", header: "Date", value: row => row.date, render: row => formatDate(row.date) },
        { key: "studentId", header: "Admission No", render: row => <span className="record-id">{row.studentId || "—"}</span> },
        { key: "studentName", header: "Student", render: row => <b className="text-title">{row.studentName || "—"}</b> },
        ...placementColumns,
        { key: "reason", header: "Reason", render: row => <span className="reason-cell" title={row.reason}>{row.reason || "—"}</span> },
        { key: "by", header: "Approved By", render: row => row.by || <span className="muted">—</span> },
        { key: "status", header: "Status", render: row => <span className={`status-pill ${row.status === "Done" ? "" : "draft"}`}><i/> {row.status}</span> },
    ];
    const exportView = (format: ExportFormat) => exportSheet(format, content.title, sheetFromColumns(columns, shown.current), `${shown.current.length} transfers`);
    const undo = async () => {
        if (!undoing) return;
        setBusy(true);
        try {
            await axiosInstance.post(`/school/transfers/${undoing.id}/undo`);
            await reloadAfterMove();
            toast.success(`${undoing.studentName}'s ${content.title.toLowerCase()} was undone`);
            setUndoing(null);
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    return <div className="operations-page">
        <PageHead title={content.title} description={content.description} onExport={exportView} onRefresh={() => void classChanges.load(true)}>
            {mode === "academic" && <button className="btn btn-primary" onClick={() => setPromoting(true)}><Icon name="award" size={16}/>{content.button}</button>}
            {mode === "branch" && <button className="btn btn-primary" onClick={() => setBranching(true)}><Icon name="building" size={16}/>{content.button}</button>}
            {mode === "class" && <button className="btn btn-primary" onClick={() => setChanging(true)}><Icon name="refresh" size={16}/>{content.button}</button>}
        </PageHead>
        <ModuleTabs group="transfers"/>
        <DataTable rows={list} columns={columns} viewRef={shown} title={content.title} selectable={false} initialSort={{ key: "date", dir: "desc" }}
            filters={<select value={status} onChange={event => setStatus(event.target.value)} aria-label="Transfer status"><option value="">All statuses</option><option value="Done">Done</option><option value="Undone">Undone</option><option value="Pending">Pending</option></select>}
            emptyText={content.empty}
            actions={row => row.status === "Done" ? <button title="Undo transfer" onClick={() => setUndoing(row)}><Icon name="refresh" size={15}/></button> : <span className="muted-small">Undone</span>}/>
        <ChangeClassModal open={changing} onClose={() => setChanging(false)}/>
        <PromoteClassModal open={promoting} onClose={() => setPromoting(false)}/>
        <BranchTransferModal open={branching} onClose={() => setBranching(false)}/>
        <Modal variant="confirm" open={!!undoing} onClose={() => !busy && setUndoing(null)} title={`Undo ${content.title}`}
            subtitle={undoing ? `Return ${undoing.studentName} to the previous placement. Transfers with destination marks cannot be undone.` : ""}
            footer={<><button className="btn btn-cancel" disabled={busy} onClick={() => setUndoing(null)}>Cancel</button><button className="btn btn-delete-confirm" disabled={busy} onClick={() => void undo()}>{busy ? "Undoing…" : "Yes, Undo"}</button></>}><></></Modal>
    </div>;
}
