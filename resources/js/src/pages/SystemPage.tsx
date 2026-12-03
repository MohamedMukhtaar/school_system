import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import Icon from "../components/Icon";
import PageHead from "../components/PageHead";
import Modal from "../components/Modal";
import DataTable, { Column } from "../components/DataTable";
import DatePicker from "../components/DatePicker";
import SearchSelect from "../components/SearchSelect";
import axiosInstance from "../utils/axios";
import { apiError, reloadAll } from "../lib/remote";
import ModuleTabs from "../components/ModuleTabs";

/** One entry of the server's activity log (see ActivityController). */
type Entry = {
    id: string; module: string; event: string; description: string; type: string; recordId: string; recordName: string;
    changes: { field: string; old: string; new: string }[]; reason: string; user: string; ip: string; date: string;
    restorable?: boolean;
};

const toEntry = (a: any): Entry => ({
    id: String(a.id), module: a.module || "", event: a.event || "", description: a.description || "", type: a.type || "", recordId: a.record_id || "",
    recordName: a.record_name || "", changes: a.changes || [], reason: a.reason || "", user: a.user || "System", ip: a.ip || "", date: a.date || "", restorable: !!a.restorable,
});
const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso || "—" : d.toLocaleString("en-US", { month: "short", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
const EVENTS = ["created", "updated", "deleted", "restored", "graduated", "login", "logout"];
const label = (event: string) => event ? event[0].toUpperCase() + event.slice(1).replace(/_/g, " ") : "—";

/** Activity Logs (/logs) and Trash (/trash), both read from the server's activity log. */
export default function SystemPage() {
    const { pathname } = useLocation();
    return pathname === "/trash" ? <Trash/> : <ActivityLogs/>;
}

function ActivityLogs() {
    const [rows, setRows] = useState<Entry[]>([]);
    const [modules, setModules] = useState<string[]>([]);
    const [filters, setFilters] = useState({ module: "", event: "", from: "", to: "" });
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<Entry | null>(null);

    const load = () => {
        setLoading(true);
        axiosInstance.get("/school/activity", { params: { per_page: 100, ...filters } })
            .then(r => { setRows((r.data?.data || []).map(toEntry)); setModules(r.data?.modules || []); })
            .catch(error => toast.error(apiError(error)))
            .finally(() => setLoading(false));
    };
    useEffect(load, [filters]); // eslint-disable-line react-hooks/exhaustive-deps
    const set = (key: keyof typeof filters, value: string) => setFilters(current => ({ ...current, [key]: value }));

    const columns: Column<Entry>[] = [
        { key: "date", header: "When", value: e => e.date, render: e => when(e.date) },
        { key: "user", header: "Who", render: e => <b>{e.user}</b> },
        { key: "description", header: "What Happened", value: e => `${e.description} ${e.recordName}`, render: e => <span>{e.description}{e.recordName && !e.description.includes(e.recordName) && <b> · {e.recordName}</b>}</span> },
        { key: "module", header: "Module" },
        { key: "event", header: "Action", value: e => label(e.event) },
        { key: "old", header: "Old Value", value: e => e.changes[0] ? `${e.changes[0].field}: ${e.changes[0].old}` : "—", render: e => e.changes[0] ? <span className="audit-old">{e.changes[0].field}: {e.changes[0].old}</span> : "—" },
        { key: "new", header: "New Value", value: e => e.changes[0] ? `${e.changes[0].field}: ${e.changes[0].new}` : "—", render: e => e.changes[0] ? <span className="audit-new">{e.changes[0].new}{e.changes.length > 1 && <small> +{e.changes.length - 1} more</small>}</span> : "—" },
        { key: "ip", header: "IP Address", value: e => e.ip || "—" },
    ];

    return <>
        <ModuleTabs group="system-operations"/>
        <PageHead title="Activity Logs" description="Who changed what and when, across the school system (latest 100 for the filters chosen)."/>
        <DataTable rows={rows} columns={columns} title="Activity Logs" selectable={false} emptyText={loading ? "Loading activity…" : "No activity for these filters."} initialSort={{ key: "date", dir: "desc" }}
            filters={<>
                <SearchSelect value={filters.module} onChange={v => set("module", v)} choices={modules.map(m => ({ value: m, label: m.replace(/([a-z])([A-Z])/g, "$1 $2") }))} placeholder="All modules"/>
                <select value={filters.event} onChange={e => set("event", e.target.value)} aria-label="Action"><option value="">All actions</option>{EVENTS.map(e => <option key={e} value={e}>{label(e)}</option>)}</select>
                <div className="charge-date-range" aria-label="Activity date range">
                    <DatePicker value={filters.from} max={filters.to || undefined} onChange={v => set("from", v)} placeholder="From date" ariaLabel="From"/>
                    <span>to</span>
                    <DatePicker value={filters.to} min={filters.from || undefined} onChange={v => set("to", v)} placeholder="To date" ariaLabel="To"/>
                </div>
            </>}
            actions={e => <button title="View details" onClick={() => setSelected(e)}><Icon name="eye" size={15}/></button>}/>
        <Modal open={!!selected} onClose={() => setSelected(null)} title="Activity Details" footer={<button className="btn btn-primary" onClick={() => setSelected(null)}>Close</button>}>
            {selected && <div className="log-details">
                <p><span>Activity ID</span><b>{selected.id}</b></p>
                <p><span>Who</span><b>{selected.user}</b></p>
                <p><span>What happened</span><b>{selected.description}</b></p>
                {selected.recordName && <p><span>Record</span><b>{selected.recordName}{selected.recordId && selected.recordId !== selected.recordName ? ` (${selected.recordId})` : ""}</b></p>}
                <p><span>Module</span><b>{selected.module}</b></p>
                {selected.reason && <p><span>Reason</span><b>{selected.reason}</b></p>}
                <p><span>IP Address</span><b>{selected.ip || "—"}</b></p>
                <p><span>Date & Time</span><b>{when(selected.date)}</b></p>
                {selected.changes.length > 0 && <table className="log-changes"><thead><tr><th>Field</th><th>Old</th><th>New</th></tr></thead><tbody>{selected.changes.map(c => <tr key={c.field}><td>{c.field}</td><td><span className="audit-old">{c.old}</span></td><td><span className="audit-new">{c.new}</span></td></tr>)}</tbody></table>}
            </div>}
        </Modal>
    </>;
}

function Trash() {
    const [server, setServer] = useState<Entry[]>([]);
    const [loading, setLoading] = useState(true);
    const [removing, setRemoving] = useState<Entry | null>(null);
    const [busy, setBusy] = useState(false);
    const rows = server;

    const load = () => {
        setLoading(true);
        axiosInstance.get("/school/trash").then(r => setServer((r.data?.data || []).map(toEntry))).catch(error => toast.error(apiError(error))).finally(() => setLoading(false));
    };
    useEffect(load, []);

    const restore = async (item: Entry) => {
        if (busy) return;
        setBusy(true);
        try {
            await axiosInstance.post(`/school/trash/${item.id}/restore`);
            toast.success(`${item.recordName || item.type} restored`);
            load();
            void reloadAll();   // the restored record shows again on its page
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };
    const removeForever = async () => {
        if (!removing || busy) return;
        setBusy(true);
        try { await axiosInstance.delete(`/school/trash/${removing.id}`); toast.success("Removed permanently"); setRemoving(null); load(); }
        catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    const columns: Column<Entry>[] = [
        { key: "recordId", header: "ID", render: e => <b className="record-id">{e.recordId || "—"}</b> },
        { key: "recordName", header: "Deleted Record", render: e => <b>{e.recordName || e.description}</b> },
        { key: "type", header: "Type" },
        { key: "reason", header: "Reason", render: e => <span className="reason-cell" title={e.reason}>{e.reason || "—"}</span> },
        { key: "user", header: "Deleted By" },
        { key: "date", header: "Deleted On", value: e => e.date, render: e => when(e.date) },
    ];

    return <>
        <ModuleTabs group="system-operations"/>
        <PageHead title="Trash" description="Deleted records with the reason given. Restore them, or remove them for good."/>
        <DataTable rows={rows} columns={columns} title="Trash" selectable={false} initialSort={{ key: "date", dir: "desc" }}
            emptyText={loading ? "Loading trash…" : "Trash is empty. Deleted records appear here with the reason given."}
            actions={e => <>
                {e.restorable ? <button title="Restore" disabled={busy} onClick={() => void restore(e)}><Icon name="refresh" size={15}/></button> : <span className="muted-small" title="Removed for good (only the history is kept)">History</span>}
                <button className="danger" title={e.restorable ? "Delete permanently" : "Remove from the list"} onClick={() => setRemoving(e)}><Icon name="delete" size={15}/></button>
            </>}/>
        <Modal variant="confirm" open={!!removing} onClose={() => setRemoving(null)} title={removing?.restorable ? "Delete Permanently" : "Remove from Trash"}
            subtitle={removing?.restorable ? "This record cannot be restored after permanent deletion." : "The record is already gone; this only removes the entry from the trash list (the activity log keeps it)."}
            footer={<><button className="btn btn-cancel" onClick={() => setRemoving(null)}>Cancel</button><button className="btn btn-delete-confirm" disabled={busy} onClick={() => void removeForever()}>Yes, Delete</button></>}><></></Modal>
    </>;
}
