import { FormEvent, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiError } from "../../lib/remote";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import StatusBadge from "../../components/StatusBadge";
import SearchSelect from "../../components/SearchSelect";
import DataTable, { Column } from "../../components/DataTable";
import { userApi } from "../../services/user";
import { IRootState } from "../../store";
import { collectionApi, formatDate, SYSTEM_ACTOR, todayIso, useDb } from "../../lib/schoolData";

type Kind = "students" | "teachers" | "users";
type Person = { id: string; name: string; detail: string; status: "Active" | "Inactive"; reason: string; date: string; who: string };

const TABS: { kind: Kind; label: string; singular: string; detail: string }[] = [
    { kind: "students", label: "Students", singular: "Student", detail: "Class" },
    { kind: "teachers", label: "Teachers", singular: "Teacher", detail: "Subject" },
    { kind: "users", label: "Users", singular: "User", detail: "Email" },
];

/** Settings → Status: deactivate or re-activate students, teachers and system users. */
export default function StatusSettings() {
    const [kind, setKind] = useState<Kind>("students");
    const tab = TABS.find(t => t.kind === kind)!;
    const { db } = useDb();
    const client = useQueryClient();
    const me = useSelector((state: IRootState) => state.auth.user);
    const users = useQuery({ queryKey: ["users", "status-settings"], queryFn: () => userApi.getAll({ per_page: 200, sort_by: "name", sort_direction: "asc" }), enabled: kind === "users" });
    const [open, setOpen] = useState(false);
    const [personId, setPersonId] = useState("");
    const [status, setStatus] = useState("");
    const [reason, setReason] = useState("");

    // graduated students are handled in the Graduation section, so they are not listed here
    const people = useMemo<Person[]>(() => kind === "students"
        ? db.students.filter(s => s.status !== "Graduated").map(s => ({ id: s.id, name: s.name, detail: db.classes.find(c => c.id === s.classId)?.name || s.classId, status: s.status as Person["status"], reason: s.statusReason || "", date: s.statusDate || "", who: s.updatedBy || SYSTEM_ACTOR }))
        : kind === "teachers"
            ? db.teachers.map(t => ({ id: t.id, name: t.name, detail: t.subject, status: t.status, reason: t.statusReason || "", date: t.statusDate || "", who: t.updatedBy || SYSTEM_ACTOR }))
            : (users.data?.data || []).map(u => ({ id: String(u.id), name: u.name, detail: u.email, status: u.status === "inactive" ? "Inactive" as const : "Active" as const, reason: "", date: "", who: "" })),
    [kind, db.students, db.teachers, db.classes, users.data]);
    const inactive = people.filter(p => p.status === "Inactive");
    const selected = people.find(p => p.id === personId);
    // only the opposite of the current status can be chosen
    const options = selected ? [selected.status === "Active" ? "Inactive" : "Active"] : [];

    const userStatus = useMutation({
        mutationFn: ({ id, next }: { id: string; next: string }) => userApi.update(id, { status: next.toLowerCase() }),
        onSuccess: () => { client.invalidateQueries({ queryKey: ["users"] }); },
        onError: (error: any) => toast.error(error?.message || "Could not update the user"),
    });

    const apply = async (person: Person, next: string, note: string) => {
        if (kind === "users") await userStatus.mutateAsync({ id: person.id, next });
        else if (kind === "students") { const row = db.students.find(s => s.id === person.id); if (row) await collectionApi("students").update({ ...row, status: next as "Active" | "Inactive", statusReason: note, statusDate: todayIso(), statusOnly: true }); }
        else { const row = db.teachers.find(t => t.id === person.id); if (row) await collectionApi("teachers").update({ ...row, status: next as "Active" | "Inactive", statusReason: note, statusDate: todayIso() }); }
        toast.success(`${person.name} is now ${next}`);
    };

    const openModal = () => { setPersonId(""); setStatus(""); setReason(""); setOpen(true); };
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!selected || !status) return;
        try { await apply(selected, status, reason.trim()); setOpen(false); } catch (error) { if (kind !== "users") toast.error(apiError(error)); }
    };

    const columns: Column<Person>[] = [
        { key: "id", header: "ID", render: p => <span className="record-id">{p.id}</span> },
        { key: "name", header: tab.singular, render: p => <b className="text-title">{p.name}</b> },
        { key: "detail", header: tab.detail },
        ...(kind === "users" ? [] : [{ key: "reason", header: "Reason", value: (p: Person) => p.reason || "—" }, { key: "date", header: "Since", value: (p: Person) => p.date, render: (p: Person) => formatDate(p.date) }]),
        { key: "status", header: "Status", render: p => <StatusBadge value={p.status}/> },
        ...(kind === "users" ? [] : [{ key: "who", header: "Who" }]),
    ];

    return <div className="settings-status">
        <div className="settings-title"><div><h2>Status</h2><p>Deactivate or re-activate students, teachers and users. The table lists everyone who is currently inactive.</p></div><button className="btn btn-primary" onClick={openModal}><Icon name="plus" size={16}/> Add Status</button></div>
        <div className="role-tabs status-kind-tabs">{TABS.map(t => <button key={t.kind} className={kind === t.kind ? "active" : ""} onClick={() => setKind(t.kind)}><Icon name={t.kind === "students" ? "users" : t.kind === "teachers" ? "school" : "roles"} size={14}/><span>{t.label}</span></button>)}</div>
        <DataTable key={kind} rows={inactive} columns={columns} title={`Inactive ${tab.label}`} selectable={false} emptyText={kind === "users" && users.isLoading ? "Loading users…" : `No inactive ${tab.label.toLowerCase()}.`}
            actions={p => <button title="Activate" onClick={() => void apply(p, "Active", "").catch(error => kind !== "users" && toast.error(apiError(error)))}><Icon name="unlock" size={14}/></button>}/>
        <Modal open={open} onClose={() => setOpen(false)} title={`Add ${tab.singular} Status`}
            footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="status-form" disabled={!selected || !status || userStatus.isPending}>Save Status</button></>}>
            <form id="status-form" className="form-grid clean-form" onSubmit={submit}>
                <label className="field full"><span>{tab.singular} <i>*</i></span>
                    <SearchSelect value={personId} onChange={id => { setPersonId(id); setStatus(""); }} placeholder={`Select ${tab.singular.toLowerCase()}`}
                        choices={people.filter(p => kind !== "users" || p.id !== String(me?.id)).map(p => ({ value: p.id, label: p.name, hint: `${p.detail} · ${p.status}` }))}/>
                </label>
                <label className="field full"><span>New Status <i>*</i></span>
                    <select value={status} onChange={e => setStatus(e.target.value)} disabled={!selected}><option value="">{selected ? "Select status" : `Select a ${tab.singular.toLowerCase()} first`}</option>{options.map(o => <option key={o}>{o}</option>)}</select>
                    {selected && <small className="field-hint">{selected.name} is currently {selected.status}.</small>}
                </label>
                {kind !== "users" && <label className="field full"><span>Reason</span><input value={reason} onChange={e => setReason(e.target.value)} placeholder="Optional, e.g. Transferred to another school"/></label>}
            </form>
        </Modal>
    </div>;
}
