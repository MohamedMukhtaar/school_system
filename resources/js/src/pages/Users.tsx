import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { userApi } from "../services/user";
import { roleApi } from "../services/role";
import { IUser } from "../types";
import { usePermission } from "../hooks/usePermission";
import PageHeader from "../components/PageHeader";
import Modal from "../components/Modal";
import Icon from "../components/Icon";

type UserForm = { name: string; email: string; phone: string; role_id: string; status: string; password: string; password_confirmation: string };
const emptyForm: UserForm = { name: "", email: "", phone: "", role_id: "", status: "active", password: "", password_confirmation: "" };

export default function Users() {
    const client = useQueryClient();
    const { hasPermission } = usePermission();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [editing, setEditing] = useState<IUser | null>(null);
    const [deleting, setDeleting] = useState<IUser | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState<UserForm>(emptyForm);

    const users = useQuery({ queryKey: ["users", page, query], queryFn: () => userApi.getAll({ page, per_page: 10, search_term: query || undefined, search_fields: "name,email", sort_by: "created_at", sort_direction: "desc" }) });
    const roles = useQuery({ queryKey: ["roles-options"], queryFn: () => roleApi.getAll({ per_page: 100, sort_by: "name", sort_direction: "asc" }) });
    const records = users.data?.data || [];
    const total = users.data?.total || 0;
    const active = useMemo(() => records.filter(user => user.status !== "inactive").length, [records]);

    const save = useMutation({ mutationFn: async () => { const payload: any = {...form, role_id: Number(form.role_id)}; if (editing && !payload.password) { delete payload.password; delete payload.password_confirmation; } return editing ? userApi.update(editing.id, payload) : userApi.create(payload); }, onSuccess: () => { toast.success(editing ? "User updated" : "User created"); client.invalidateQueries({queryKey:["users"]}); closeModal(); }, onError: (error: any) => toast.error(error?.message || "Could not save user") });
    const remove = useMutation({ mutationFn: (id: number) => userApi.delete(id), onSuccess: () => { toast.success("User moved to trash"); client.invalidateQueries({queryKey:["users"]}); setDeleting(null); }, onError: (error: any) => toast.error(error?.message || "Could not delete user") });

    const closeModal = () => { setModalOpen(false); setEditing(null); setForm(emptyForm); };
    const openCreate = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };
    const openEdit = (user: IUser) => { setEditing(user); setForm({ name: user.name, email: user.email, phone: user.phone || "", role_id: String(user.roles?.[0]?.id || ""), status: user.status || "active", password: "", password_confirmation: "" }); setModalOpen(true); };
    const submit = (event: FormEvent) => { event.preventDefault(); if (form.password !== form.password_confirmation) return toast.error("Passwords do not match"); save.mutate(); };
    const update = (field: keyof UserForm, value: string) => setForm(current => ({...current, [field]: value}));

    return <>
        <PageHeader title="Users" description="Manage staff accounts, roles, and account access." actionLabel={hasPermission("create users") ? "Add User" : undefined} onAction={openCreate}/>
        <div className="stat-grid"><div className="stat-card"><span className="stat-icon coral"><Icon name="users"/></span><div><small>Total Users</small><strong>{total}</strong></div></div><div className="stat-card"><span className="stat-icon green"><Icon name="shield"/></span><div><small>Active on this page</small><strong>{active}</strong></div></div><div className="stat-card"><span className="stat-icon blue"><Icon name="roles"/></span><div><small>Available Roles</small><strong>{roles.data?.total || roles.data?.data?.length || 0}</strong></div></div></div>
        <section className="panel template-datatable"><div className="panel-toolbar"><form className="table-search" onSubmit={e => {e.preventDefault(); setPage(1); setQuery(search)}}><Icon name="search" size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"/></form><div className="table-tools"><select><option>Select Users</option><option>All Users</option></select><select><option>Role</option><option>Administrator</option><option>Teacher</option></select></div></div>
            <div className="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Phone</th><th>Status</th><th>Created</th><th className="align-right">Actions</th></tr></thead><tbody>
                {users.isLoading ? <tr><td colSpan={6}><div className="table-state"><span className="spinner"/>Loading users...</div></td></tr> : users.isError ? <tr><td colSpan={6}><div className="table-state error">Unable to load users. Check the API connection.</div></td></tr> : records.length === 0 ? <tr><td colSpan={6}><div className="table-state">No users found.</div></td></tr> : records.map((user,index) => <tr key={user.id}><td><div className="user-cell"><img className="table-avatar" src={`/assets/img/profiles/avatar-0${(index%6)+1}.jpg`} alt=""/><div><b>{user.name}</b><small>{user.email}</small></div></div></td><td><span className="role-badge">{user.roles?.[0]?.name || "Unassigned"}</span></td><td>{user.phone || "—"}</td><td><span className={`status ${user.status === "inactive" ? "inactive" : "active"}`}><i/>{user.status || "active"}</span></td><td>{user.created_at ? new Intl.DateTimeFormat("en", {dateStyle:"medium"}).format(new Date(user.created_at)) : "—"}</td><td><div className="row-actions"><button title="View"><Icon name="eye" size={15}/></button>{hasPermission("edit users") && <button onClick={() => openEdit(user)} title="Edit"><Icon name="edit" size={15}/></button>}{hasPermission("delete users") && <button className="danger" onClick={() => setDeleting(user)} title="Delete"><Icon name="delete" size={15}/></button>}</div></td></tr>)}
            </tbody></table></div>
            <div className="datatable-footer"><div>Row Per Page <select><option>10</option><option>25</option></select> Entries</div><div className="circle-pagination"><button disabled={page <= 1} onClick={() => setPage(page-1)}>‹</button><b>{page}</b><button disabled={page >= (users.data?.last_page || 1)} onClick={() => setPage(page+1)}>›</button></div></div>
        </section>
        <Modal open={modalOpen} onClose={closeModal} title={editing ? "Edit User" : "Add User"} footer={<><button className="btn btn-cancel" onClick={closeModal}>Cancel</button><button className="btn btn-primary" form="user-form" disabled={save.isPending}>{save.isPending ? "Saving..." : editing ? "Save Changes" : "Add User"}</button></>}>
            <form id="user-form" className="form-grid clean-form" onSubmit={submit}><div className="image-upload-row full"><div className="image-placeholder"><span>⊕</span>Add Image</div><div><button type="button" className="upload-button">Upload Image</button><p>JPEG, PNG up to 2 MB</p></div></div><label className="field full"><span>Full Name <i>*</i></span><input required value={form.name} onChange={e => update("name",e.target.value)}/></label><label className="field full"><span>Email <i>*</i></span><input required type="email" value={form.email} onChange={e => update("email",e.target.value)}/></label><label className="field"><span>Phone</span><input value={form.phone} onChange={e => update("phone",e.target.value)}/></label><label className="field"><span>Role <i>*</i></span><select required value={form.role_id} onChange={e => update("role_id",e.target.value)}><option value="">Select</option>{roles.data?.data?.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className="field full"><span>Status</span><select value={form.status} onChange={e => update("status",e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></label><label className="field"><span>Password {!editing && <i>*</i>}</span><input required={!editing} minLength={8} type="password" value={form.password} onChange={e => update("password",e.target.value)}/></label><label className="field"><span>Confirm Password {!editing && <i>*</i>}</span><input required={!editing} type="password" value={form.password_confirmation} onChange={e => update("password_confirmation",e.target.value)}/></label></form>
        </Modal>
        <Modal variant="confirm" open={!!deleting} onClose={() => setDeleting(null)} title="Delete User" subtitle="Are you sure you want to delete user?" footer={<><button className="btn btn-cancel" onClick={() => setDeleting(null)}>Cancel</button><button className="btn btn-delete-confirm" onClick={() => deleting && remove.mutate(deleting.id)} disabled={remove.isPending}>{remove.isPending ? "Deleting..." : "Yes Delete"}</button></>}><></></Modal>
    </>;
}
