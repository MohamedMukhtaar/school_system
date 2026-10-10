/* Class Changes (table transfers): students moved to another class during the year, and whole classes promoted
   to the next grade for a new academic year. Every change can be undone. */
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

export default function ClassChangesPage() {
    const rows = useRemote(classChanges) as unknown as ClassChange[];
    const [classes] = useCollection("classes");
    const [type, setType] = useState("");
    const [changing, setChanging] = useState(false);
    const [promoting, setPromoting] = useState(false);
    const [undoing, setUndoing] = useState<ClassChange | null>(null);
    const [busy, setBusy] = useState(false);
    const shown = useRef<ClassChange[]>(rows);
    const className = (id: string) => classes.find(c => c.id === id)?.name || id || "—";

    const columns: Column<ClassChange>[] = [
        { key: "date", header: "Date", value: r => r.date, render: r => formatDate(r.date) },
        { key: "type", header: "Type", render: r => <span className={`status-pill ${r.type === "Promotion" ? "" : "pending"}`}><i/> {r.type}</span> },
        { key: "studentId", header: "Admission No", render: r => <span className="record-id">{r.studentId}</span> },
        { key: "studentName", header: "Student", render: r => <b>{r.studentName}</b> },
        { key: "fromClass", header: "From Class", value: r => `${className(r.fromClass)} ${r.fromYear}`, render: r => <span>{className(r.fromClass)} <small>{r.fromYear}</small></span> },
        { key: "toClass", header: "To Class", value: r => `${className(r.toClass)} ${r.toYear}`, render: r => <span>{className(r.toClass)} <small>{r.toYear}</small></span> },
        { key: "reason", header: "Reason", render: r => <span className="reason-cell" title={r.reason}>{r.reason || "—"}</span> },
        { key: "by", header: "Approved By" },
        { key: "status", header: "Status", render: r => <span className={`status-pill ${r.status === "Done" ? "" : "draft"}`}><i/> {r.status}</span> },
    ];
    const list = rows.filter(r => !type || r.type === type);
    const exportView = (format: ExportFormat) => exportSheet(format, "Class Changes", sheetFromColumns(columns, shown.current), `${shown.current.length} changes`);

    const undo = async () => {
        if (!undoing) return;
        setBusy(true);
        try {
            await axiosInstance.post(`/school/transfers/${undoing.id}/undo`);
            await reloadAfterMove();
            toast.success(`${undoing.studentName} is back in ${className(undoing.fromClass)}`);
            setUndoing(null);
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    return <div className="operations-page">
        <PageHead title="Class Changes" description="Move a student to another class, or promote a whole class to the next grade for the new academic year." onExport={exportView} onRefresh={() => void classChanges.load(true)}>
            <button className="btn btn-secondary" onClick={() => setChanging(true)}><Icon name="users" size={16}/> Change Class</button>
            <button className="btn btn-primary" onClick={() => setPromoting(true)}><Icon name="award" size={16}/> Promote Class</button>
        </PageHead>
        <ModuleTabs group="enrollments"/>
        <DataTable rows={list} columns={columns} viewRef={shown} title="Class Changes" selectable={false} initialSort={{ key: "date", dir: "desc" }}
            filters={<select value={type} onChange={e => setType(e.target.value)} aria-label="Type"><option value="">All changes</option><option>Class Change</option><option>Promotion</option></select>}
            emptyText="No class changes yet. Use Change Class for one student or Promote Class at the end of the year."
            actions={r => r.status === "Done" ? <button title="Undo" onClick={() => setUndoing(r)}><Icon name="refresh" size={15}/></button> : <span className="muted-small">Undone</span>}/>
        <ChangeClassModal open={changing} onClose={() => setChanging(false)}/>
        <PromoteClassModal open={promoting} onClose={() => setPromoting(false)}/>
        <Modal variant="confirm" open={!!undoing} onClose={() => setUndoing(null)} title="Undo Class Change"
            subtitle={undoing ? `${undoing.studentName} goes back to ${className(undoing.fromClass)} (${undoing.fromYear}).` : ""}
            footer={<><button className="btn btn-cancel" onClick={() => setUndoing(null)}>Cancel</button><button className="btn btn-delete-confirm" disabled={busy} onClick={() => void undo()}>Yes, Undo</button></>}><></></Modal>
    </div>;
}
