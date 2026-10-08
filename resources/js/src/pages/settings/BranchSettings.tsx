import { FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import DeleteDialog from "../../components/DeleteDialog";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import axiosInstance from "../../utils/axios";
import { apiError, attempt, currentBranchId, setCurrentBranchId } from "../../lib/remote";
import { SettingsHead, Tag, longDate } from "./settingsKit";

type Branch = { id: string; name: string; code: string; phone: string; email: string; status: string; createdAt: string };
type Member = { id: string; name: string; email: string; role: string; primary: boolean };
type Option = { id: string; name: string };

const EMPTY = { name: "", code: "", phone: "", email: "", status: "active" };
const toBranch = (b: any): Branch => ({ id: String(b.id), name: b.name, code: b.code, phone: b.phone || "", email: b.email || "", status: b.status, createdAt: String(b.created_at || "").slice(0, 10) });

/** Opens another branch: every screen reloads with that branch's data. */
export const switchBranch = (id: string) => { setCurrentBranchId(id); window.location.reload(); };

/** Settings → Branches: the school's branches and which users can open each one. */
export default function BranchSettings() {
    const [rows, setRows] = useState<Branch[]>([]);
    const [loading, setLoading] = useState(true);
    const view = useRef<Branch[]>([]);
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<Branch | null>(null);
    const [form, setForm] = useState(EMPTY);
    const [busy, setBusy] = useState(false);
    const [deleting, setDeleting] = useState<Branch | null>(null);
    const [access, setAccess] = useState<Branch | null>(null);
    const current = currentBranchId();

    const load = () => axiosInstance.get("/branches").then(r => setRows((r.data?.data || []).map(toBranch))).catch(e => toast.error(apiError(e))).finally(() => setLoading(false));
    useEffect(() => { void load(); }, []);

    const original = editing ? { name: editing.name, code: editing.code, phone: editing.phone, email: editing.email, status: editing.status } : EMPTY;
    const dirty = JSON.stringify(form) !== JSON.stringify(original);
    const openForm = (branch: Branch | null) => { setEditing(branch); setForm(branch ? { name: branch.name, code: branch.code, phone: branch.phone, email: branch.email, status: branch.status } : EMPTY); setOpen(true); };

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        const body = { ...form, name: form.name.trim(), code: form.code.trim().toUpperCase(), phone: form.phone.trim() || null, email: form.email.trim() || null };
        setBusy(true);
        const ok = await attempt(() => editing ? axiosInstance.patch(`/branches/${editing.id}`, body) : axiosInstance.post("/branches", body), editing ? "Branch updated" : "Branch added");
        setBusy(false);
        if (ok) { setOpen(false); void load(); }
    };

    const columns: Column<Branch>[] = [
        { key: "code", header: "Code", render: b => <span className="record-id">{b.code}</span> },
        { key: "name", header: "Branch", render: b => <b className="text-title">{b.name}{b.id === current && <small className="branch-current"> (working here)</small>}</b> },
        { key: "phone", header: "Phone", value: b => b.phone || "—" },
        { key: "email", header: "Email", value: b => b.email || "—" },
        { key: "createdAt", header: "Created", render: b => longDate(b.createdAt) },
        { key: "status", header: "Status", value: b => b.status, render: b => <Tag value={b.status === "active" ? "Active" : "Inactive"}/> },
    ];

    return <div className="set-page">
        <SettingsHead title="Branches" subtitle="Every branch keeps its own students, staff, classes and money; users only see the branches they are given" sheet={() => sheetFromColumns(columns, view.current)} onRefresh={() => void load()}>
            <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Branch</button>
        </SettingsHead>
        <DataTable rows={rows} columns={columns} title="Branches" viewRef={view} selectable={false} emptyText={loading ? "Loading branches…" : "No branches yet."}
            actions={b => <>
                {b.id !== current && b.status === "active" && <button title="Work in this branch" onClick={() => switchBranch(b.id)}><Icon name="check" size={15}/></button>}
                <button title="Users with access" onClick={() => setAccess(b)}><Icon name="users" size={15}/></button>
                <button title="Edit" onClick={() => openForm(b)}><Icon name="edit" size={15}/></button>
                <button title="Delete" className="danger" onClick={() => setDeleting(b)}><Icon name="delete" size={15}/></button>
            </>}/>
        <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Branch" : "Add Branch"} footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="branch-form" disabled={!dirty || busy}>{busy ? "Saving…" : editing ? "Save Changes" : "Add Branch"}</button></>}>
            <form id="branch-form" className="form-grid clean-form" onSubmit={save}>
                <label className="field"><span>Branch Name <i>*</i></span><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Hodan Branch"/></label>
                <label className="field"><span>Code <i>*</i></span><input required maxLength={20} value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })} placeholder="e.g. HDN"/></label>
                <label className="field"><span>Phone</span><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}/></label>
                <label className="field"><span>Email</span><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}/></label>
                <label className="field"><span>Status</span><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
            </form>
        </Modal>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete Branch" message={`Delete ${deleting?.name || "this branch"}? Its records stay in the database but nobody can open the branch.`}
            blocked={deleting && deleting.id === current ? "You are working in this branch. Switch to another branch first." : null}
            onDelete={async () => { if (!deleting) return; if (await attempt(() => axiosInstance.delete(`/branches/${deleting.id}`), "Branch deleted")) { setDeleting(null); void load(); } }}/>
        {access && <BranchAccess branch={access} onClose={() => setAccess(null)}/>}
    </div>;
}

/** Users who can open a branch, with the role they have there. */
function BranchAccess({ branch, onClose }: { branch: Branch; onClose: () => void }) {
    const [members, setMembers] = useState<Member[]>([]);
    const [users, setUsers] = useState<Option[]>([]);
    const [roles, setRoles] = useState<Option[]>([]);
    const [form, setForm] = useState({ userId: "", roleId: "", primary: false });
    const [busy, setBusy] = useState(false);

    const load = () => axiosInstance.get(`/branches/${branch.id}/users`).then(r => setMembers((r.data?.data || []).map((u: any) => ({
        id: String(u.id), name: u.name, email: u.email, role: u.pivot?.role_id ? String(u.pivot.role_id) : "", primary: !!u.pivot?.is_primary,
    })))).catch(e => toast.error(apiError(e)));
    useEffect(() => {
        void load();
        axiosInstance.get("/users", { params: { per_page: 100, sort_by: "name", sort_direction: "asc" } }).then(r => setUsers((r.data?.data || []).map((u: any) => ({ id: String(u.id), name: `${u.name} (${u.email})` })))).catch(() => undefined);
        axiosInstance.get("/roles", { params: { per_page: 100 } }).then(r => setRoles((r.data?.data || []).map((x: any) => ({ id: String(x.id), name: x.name })))).catch(() => undefined);
    }, [branch.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const add = async (event: FormEvent) => {
        event.preventDefault();
        if (!form.userId || busy) return;
        setBusy(true);
        const ok = await attempt(() => axiosInstance.post(`/branches/${branch.id}/users`, { user_id: Number(form.userId), role_id: form.roleId ? Number(form.roleId) : null, is_primary: form.primary }), "Access given");
        setBusy(false);
        if (ok) { setForm({ userId: "", roleId: "", primary: false }); void load(); }
    };
    const remove = async (member: Member) => { if (await attempt(() => axiosInstance.delete(`/branches/${branch.id}/users/${member.id}`), "Access removed")) void load(); };
    const roleName = (id: string) => roles.find(r => r.id === id)?.name || "Same as the user's role";
    const free = users.filter(u => !members.some(m => m.id === u.id));

    return <Modal open onClose={onClose} title={`Users of ${branch.name}`} subtitle="Only these users can open this branch" size="wide" footer={<button className="btn btn-cancel" onClick={onClose}>Close</button>}>
        <form className="form-grid clean-form branch-access-form" onSubmit={add}>
            <label className="field"><span>User</span><select value={form.userId} onChange={e => setForm({ ...form, userId: e.target.value })}><option value="">Select user</option>{free.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
            <label className="field"><span>Role in this branch</span><select value={form.roleId} onChange={e => setForm({ ...form, roleId: e.target.value })}><option value="">Same as the user's role</option>{roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
            <div className="branch-access-actions full">
                <label className="branch-check"><input type="checkbox" checked={form.primary} onChange={e => setForm({ ...form, primary: e.target.checked })}/> Open this branch after login</label>
                <button className="btn btn-primary" disabled={!form.userId || busy}><Icon name="plus" size={15}/> Give Access</button>
            </div>
        </form>
        <section className="panel template-datatable"><div className="table-wrap"><table><thead><tr><th>User</th><th>Email</th><th>Role</th><th>Default</th><th></th></tr></thead><tbody>
            {members.length ? members.map(m => <tr key={m.id}><td><b>{m.name}</b></td><td>{m.email}</td><td>{roleName(m.role)}</td><td>{m.primary ? "Yes" : "—"}</td><td><button className="row-delete" title="Remove access" onClick={() => void remove(m)}><Icon name="delete" size={15}/></button></td></tr>)
                : <tr><td colSpan={5}>No users yet.</td></tr>}
        </tbody></table></div></section>
    </Modal>;
}
