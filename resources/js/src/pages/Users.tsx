import DeleteDialog from "../components/DeleteDialog";
import axiosInstance from "../utils/axios";
import { rowCheckProps, selectAllProps } from "../lib/selectAll";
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
    const [viewing, setViewing] = useState<IUser | null>(null);
    const [deleting, setDeleting] = useState<IUser | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState<UserForm>(emptyForm);
    const [initialForm, setInitialForm] = useState<UserForm>(emptyForm);
    const formDirty = !editing || JSON.stringify(form) !== JSON.stringify(initialForm);
    const [lockedUsers, setLockedUsers] = useState<Set<number>>(new Set());
    const [resettingUser, setResettingUser] = useState<IUser | null>(null);
    const [resetForm, setResetForm] = useState({password:"",confirmation:""});
    const [showResetPassword, setShowResetPassword] = useState(false);

    const users = useQuery({ queryKey: ["users", page, query], queryFn: () => userApi.getAll({ page, per_page: 10, search_term: query || undefined, search_fields: "name,email", sort_by: "created_at", sort_direction: "desc" }) });
    const roles = useQuery({ queryKey: ["roles-options"], queryFn: () => roleApi.getAll({ per_page: 100, sort_by: "name", sort_direction: "asc" }) });
    const records = users.data?.data || [];
    const total = users.data?.total || 0;
    const active = useMemo(() => records.filter(user => user.status !== "inactive").length, [records]);

    const save = useMutation({ mutationFn: async () => { const payload: any = {...form, role_id: Number(form.role_id)}; if (editing && !payload.password) { delete payload.password; delete payload.password_confirmation; } return editing ? userApi.update(editing.id, payload) : userApi.create(payload); }, onSuccess: () => { toast.success(editing ? "User updated" : "User created"); client.invalidateQueries({queryKey:["users"]}); closeModal(); }, onError: (error: any) => toast.error(error?.message || "Could not save user") });
    const remove = useMutation({ mutationFn: ({ id, reason }: { id: number; name: string; reason: string }) => axiosInstance.delete(`/users/${id}`, { data: { reason } }), onSuccess: () => { toast.success("User moved to trash"); client.invalidateQueries({queryKey:["users"]}); setDeleting(null); }, onError: (error: any) => toast.error(error?.message || "Could not delete user") });

    const closeModal = () => { setModalOpen(false); setEditing(null); setForm(emptyForm); };
    const openCreate = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };
    const openEdit = (user: IUser) => { const next: UserForm = { name: user.name, email: user.email, phone: user.phone || "", role_id: String(user.roles?.[0]?.id || ""), status: user.status || "active", password: "", password_confirmation: "" }; setEditing(user); setForm(next); setInitialForm(next); setModalOpen(true); };
    const submit = (event: FormEvent) => { event.preventDefault(); if (form.password !== form.password_confirmation) return toast.error("Passwords do not match"); save.mutate(); };
    const update = (field: keyof UserForm, value: string) => setForm(current => ({...current, [field]: value}));
    const toggleLock = (user: IUser) => setLockedUsers(current => { const next = new Set(current); if(next.has(user.id)){next.delete(user.id);toast.success(`${user.name} unlocked and activated`)}else{next.add(user.id);toast.success(`${user.name} locked and deactivated`)} return next; });
    const resetPassword = (user:IUser) => { setResettingUser(user); setResetForm({password:"",confirmation:""}); setShowResetPassword(false); };
    const confirmPasswordReset = async (event:FormEvent) => { event.preventDefault(); if(resetForm.password.length<8)return toast.error("Password must contain at least 8 characters"); if(resetForm.password!==resetForm.confirmation)return toast.error("Passwords do not match"); if(!resettingUser)return; try{await userApi.update(resettingUser.id,{password:resetForm.password,password_confirmation:resetForm.confirmation} as any);toast.success(`Password reset for ${resettingUser.name}`);setResettingUser(null)}catch(error:any){toast.error(error?.message||"Could not reset password")} };

    if (viewing) return <div className="record-details">
        <div className="details-heading"><div><h1>User Details</h1><p>Complete user account and contact information</p></div><button className="btn btn-light" onClick={() => setViewing(null)}>← Back to users</button></div>
        <section className="details-profile panel"><div className="user-cell"><img className="details-avatar" src={viewing.profile_image || "/assets/img/profiles/avatar-01.jpg"} alt=""/><div><h2>{viewing.name}</h2><p>USR-{String(viewing.id).padStart(5,"0")} · {viewing.user_type || "Staff"}</p></div></div><div><span className={`status-pill ${viewing.status === "inactive" ? "inactive" : ""}`}><i/> {viewing.status || "Active"}</span><small>Assigned role</small><b>{viewing.roles?.[0]?.name || "No Role"}</b></div></section>
        <div className="details-tabs"><button className="active"><Icon name="users" size={15}/> Overview</button><button>Account Access</button><button>Activity</button><button>Documents</button></div>
        <div className="details-grid"><section className="panel detail-card"><h3><Icon name="users" size={18}/> Personal Information</h3><div><dl><dt>User code</dt><dd>USR-{String(viewing.id).padStart(5,"0")}</dd><dt>Full name</dt><dd>{viewing.name}</dd><dt>User type</dt><dd>{viewing.user_type || "Staff"}</dd><dt>Status</dt><dd>{viewing.status || "Active"}</dd></dl><dl><dt>Role</dt><dd>{viewing.roles?.[0]?.name || "No Role"}</dd><dt>Created on</dt><dd>{viewing.created_at ? new Intl.DateTimeFormat("en", {dateStyle:"medium"}).format(new Date(viewing.created_at)) : "—"}</dd><dt>Provider</dt><dd>{viewing.provider || "System"}</dd></dl></div></section><section className="panel detail-card"><h3>Contact Information</h3><div><dl><dt>Phone</dt><dd>{viewing.phone || "—"}</dd><dt>Address</dt><dd>{viewing.address || "Mogadishu, Somalia"}</dd><dt>Country</dt><dd>Somalia</dd></dl><dl><dt>Email</dt><dd>{viewing.email}</dd><dt>City</dt><dd>Mogadishu</dd><dt>Email verified</dt><dd>{viewing.email_verified_at ? "Verified" : "Pending"}</dd></dl></div></section></div>
        <section className="panel detail-card notes-card"><h3>Notes</h3><p>No notes have been added for this user.</p></section>
    </div>;

    return <>
        <PageHeader title="Users" description="Manage staff accounts, roles, and account access." actionLabel={hasPermission("create users") ? "Add User" : undefined} onAction={openCreate}/>
        <section className="panel template-datatable"><div className="panel-toolbar"><form className="table-search" onSubmit={e => {e.preventDefault(); setPage(1); setQuery(search)}}><Icon name="search" size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"/></form><div className="table-tools"><select><option>Status</option><option>Active</option><option>Inactive</option></select></div></div>
            <div className="table-wrap"><table><thead><tr><th><input type="checkbox" {...selectAllProps}/></th><th>User Name</th><th>Phone</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>
                {users.isLoading ? <tr><td colSpan={7}><div className="table-state"><span className="spinner"/>Loading users...</div></td></tr> : users.isError ? <tr><td colSpan={7}><div className="table-state error">Unable to load users. Check the API connection.</div></td></tr> : records.length === 0 ? <tr><td colSpan={7}><div className="table-state">No users found.</div></td></tr> : records.map((user,index) => {const locked=lockedUsers.has(user.id)||user.status==="inactive";return <tr key={user.id}><td><input type="checkbox" {...rowCheckProps}/></td><td><div className="user-cell"><img className="table-avatar" src={user.profile_image || `/assets/img/profiles/avatar-0${(index%6)+1}.jpg`} alt=""/><b>{user.name}</b></div></td><td>{user.phone || "—"}</td><td>{user.email}</td><td>{user.roles?.[0]?.name || "No Role"}</td><td><span className={`status-pill ${locked ? "inactive" : ""}`}><i/> {locked ? "Inactive" : "Active"}</span></td><td><div className="row-actions"><button onClick={()=>resetPassword(user)} title="Reset Password"><Icon name="key" size={15}/></button><button className={locked?"":"danger"} onClick={()=>toggleLock(user)} title={locked?"Unlock / Activate":"Lock / Deactivate"}><Icon name={locked?"unlock":"lock"} size={15}/></button>{hasPermission("edit users") && <button onClick={() => openEdit(user)} title="Edit"><Icon name="edit" size={15}/></button>}{hasPermission("delete users") && <button className="danger" onClick={() => setDeleting(user)} title="Delete"><Icon name="delete" size={15}/></button>}</div></td></tr>})}
            </tbody></table></div>
            <div className="datatable-footer"><div>Row Per Page <select><option>10</option><option>25</option></select> Entries</div><div className="circle-pagination"><button disabled={page <= 1} onClick={() => setPage(page-1)}>‹</button><b>{page}</b><button disabled={page >= (users.data?.last_page || 1)} onClick={() => setPage(page+1)}>›</button></div></div>
        </section>
        <Modal open={modalOpen} onClose={closeModal} title={editing ? "Edit User" : "Add User"} footer={<><button className="btn btn-cancel" onClick={closeModal}>Cancel</button><button className="btn btn-primary" form="user-form" disabled={save.isPending || !formDirty}>{save.isPending ? "Saving..." : editing ? "Save Changes" : "Add User"}</button></>}>
            <form id="user-form" className="form-grid clean-form" onSubmit={submit}><div className="image-upload-row full"><div className="image-placeholder"><span>⊕</span>Add Image</div><div><button type="button" className="upload-button">Upload Image</button><p>JPEG, PNG up to 2 MB</p></div></div><label className="field full"><span>Full Name <i>*</i></span><input required value={form.name} onChange={e => update("name",e.target.value)}/></label><label className="field full"><span>Email <i>*</i></span><input required type="email" value={form.email} onChange={e => update("email",e.target.value)}/></label><label className="field"><span>Phone</span><input value={form.phone} onChange={e => update("phone",e.target.value)}/></label><label className="field"><span>Role <i>*</i></span><select required value={form.role_id} onChange={e => update("role_id",e.target.value)}><option value="">Select</option>{roles.data?.data?.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className="field full"><span>Status</span><select value={form.status} onChange={e => update("status",e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></label><label className="field"><span>Password {!editing && <i>*</i>}</span><input required={!editing} minLength={8} type="password" value={form.password} onChange={e => update("password",e.target.value)}/></label><label className="field"><span>Confirm Password {!editing && <i>*</i>}</span><input required={!editing} type="password" value={form.password_confirmation} onChange={e => update("password_confirmation",e.target.value)}/></label></form>
        </Modal>
        <Modal open={!!resettingUser} onClose={()=>setResettingUser(null)} title="Reset Password" subtitle={resettingUser?`Create a new password for ${resettingUser.name}`:undefined} footer={<><button className="btn btn-cancel" onClick={()=>setResettingUser(null)}>Cancel</button><button className="btn btn-primary" form="reset-password-form">Reset Password</button></>}>
            <form id="reset-password-form" className="form-grid clean-form" onSubmit={confirmPasswordReset}><label className="field full"><span>New Password <i>*</i></span><div className="password-field"><input required minLength={8} type={showResetPassword?"text":"password"} value={resetForm.password} onChange={e=>setResetForm({...resetForm,password:e.target.value})}/><button type="button" onClick={()=>setShowResetPassword(!showResetPassword)}><Icon name="eye" size={16}/></button></div><small>Use at least 8 characters.</small></label><label className="field full"><span>Confirm New Password <i>*</i></span><div className="password-field"><input required minLength={8} type={showResetPassword?"text":"password"} value={resetForm.confirmation} onChange={e=>setResetForm({...resetForm,confirmation:e.target.value})}/><button type="button" onClick={()=>setShowResetPassword(!showResetPassword)}><Icon name="eye" size={16}/></button></div></label></form>
        </Modal>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete User" message={`Are you sure you want to delete ${deleting?.name || "this user"}?`} pending={remove.isPending} onDelete={reason => deleting && remove.mutate({ id: deleting.id, name: deleting.name, reason })}/>
    </>;
}
