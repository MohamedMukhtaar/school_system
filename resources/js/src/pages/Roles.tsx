import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { roleApi } from "../services/role";
import { IRole } from "../types";
import { usePermission } from "../hooks/usePermission";
import PageHeader from "../components/PageHeader";
import Modal from "../components/Modal";
import Icon from "../components/Icon";

const pretty = (value: string) => value.replace(/\b\w/g, char => char.toUpperCase());

export default function Roles() {
    const client = useQueryClient();
    const { hasPermission } = usePermission();
    const [search, setSearch] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<IRole | null>(null);
    const [deleting, setDeleting] = useState<IRole | null>(null);
    const [name, setName] = useState("");
    const [selected, setSelected] = useState<string[]>([]);
    const roles = useQuery({ queryKey: ["roles"], queryFn: () => roleApi.getAll({ per_page: 100, sort_by: "name", sort_direction: "asc" }) });
    const permissions = useQuery({ queryKey: ["permissions"], queryFn: () => roleApi.getAvailablePermissions() });
    const filtered = useMemo(() => (roles.data?.data || []).filter(role => role.name.toLowerCase().includes(search.toLowerCase())), [roles.data, search]);
    const groups = useMemo(() => { const result: Record<string, typeof permissions.data> = {}; (permissions.data || []).forEach(permission => { const group = permission.name.split(" ").slice(1).join(" ") || "general"; (result[group] ||= []).push(permission); }); return result; }, [permissions.data]);

    const close = () => { setModalOpen(false); setEditing(null); setName(""); setSelected([]); };
    const openCreate = () => { setEditing(null); setName(""); setSelected([]); setModalOpen(true); };
    const openEdit = (role: IRole) => { setEditing(role); setName(role.name); setSelected(role.permissions?.map(permission => permission.name) || []); setModalOpen(true); };
    const save = useMutation({ mutationFn: async () => { const roleResponse: any = editing ? await roleApi.update(editing.id, {name, guard_name: "web"}) : await roleApi.create({name, guard_name: "web"}); const id = editing?.id || roleResponse?.data?.id || roleResponse?.id; if (id) await roleApi.assignPermissions(id, selected); }, onSuccess: () => { toast.success(editing ? "Role updated" : "Role created"); client.invalidateQueries({queryKey:["roles"]}); close(); }, onError: (error: any) => toast.error(error?.message || "Could not save role") });
    const remove = useMutation({ mutationFn: (id: number) => roleApi.delete(id), onSuccess: () => { toast.success("Role deleted"); client.invalidateQueries({queryKey:["roles"]}); setDeleting(null); }, onError: (error: any) => toast.error(error?.message || "Could not delete role") });
    const toggle = (permission: string) => setSelected(current => current.includes(permission) ? current.filter(item => item !== permission) : [...current, permission]);
    const submit = (event: FormEvent) => { event.preventDefault(); save.mutate(); };

    return <>
        <PageHeader title="Roles & Permissions" description="Create roles and control access across the school system." actionLabel={hasPermission("create roles") ? "Add Role" : undefined} onAction={openCreate}/>
        <section className="panel template-datatable"><div className="panel-toolbar"><div className="table-search"><Icon name="search" size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"/></div><div className="table-tools"><select><option>Select Roles</option><option>All Roles</option></select><select><option>Permission</option><option>All Permissions</option></select></div></div>
            <div className="table-wrap"><table><thead><tr><th>Role</th><th>Permissions</th><th>Guard</th><th>Created</th><th className="align-right">Actions</th></tr></thead><tbody>
                {roles.isLoading ? <tr><td colSpan={5}><div className="table-state"><span className="spinner"/>Loading roles...</div></td></tr> : roles.isError ? <tr><td colSpan={5}><div className="table-state error">Unable to load roles.</div></td></tr> : filtered.length === 0 ? <tr><td colSpan={5}><div className="table-state">No roles found.</div></td></tr> : filtered.map(role => <tr key={role.id}><td><div className="role-cell"><span><Icon name="shield"/></span><div><b>{pretty(role.name)}</b><small>System access role</small></div></div></td><td><div className="permission-preview">{role.permissions?.slice(0,3).map(permission => <span key={permission.id}>{pretty(permission.name)}</span>)}{(role.permissions?.length || 0) > 3 && <i>+{(role.permissions?.length || 0)-3}</i>}{!role.permissions?.length && <em>No permissions</em>}</div></td><td><span className="role-badge">{role.guard_name}</span></td><td>{role.created_at ? new Intl.DateTimeFormat("en", {dateStyle:"medium"}).format(new Date(role.created_at)) : "—"}</td><td><div className="row-actions">{hasPermission("edit roles") && <button onClick={() => openEdit(role)}><Icon name="edit" size={17}/></button>}{hasPermission("delete roles") && role.name !== "admin" && <button className="danger" onClick={() => setDeleting(role)}><Icon name="delete" size={17}/></button>}</div></td></tr>)}
            </tbody></table></div><div className="datatable-footer"><div>Row Per Page <select><option>10</option><option>25</option></select> Entries</div><div className="circle-pagination"><button>‹</button><b>1</b><button>›</button></div></div>
        </section>
        <Modal open={modalOpen} onClose={close} title={editing ? "Edit Role" : "Create Role"} size="wide" footer={<><button className="btn btn-cancel" onClick={close}>Cancel</button><button className="btn btn-primary" form="role-form" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save Role"}</button></>}>
            <form id="role-form" className="clean-form" onSubmit={submit}><label className="field"><span>Role Name <i>*</i></span><input required value={name} onChange={e => setName(e.target.value)}/></label><div className="permissions-heading"><div><h3>Permissions</h3><p>Select what users with this role can access.</p></div><button type="button" className="text-button" onClick={() => setSelected(selected.length === permissions.data?.length ? [] : (permissions.data || []).map(item => item.name))}>{selected.length === permissions.data?.length ? "Clear all" : "Select all"}</button></div><div className="permission-groups">{Object.entries(groups).map(([group, items]) => <div className="permission-group" key={group}><h4>{pretty(group)}</h4><div>{items?.map(permission => <label className="check-row" key={permission.id}><input type="checkbox" checked={selected.includes(permission.name)} onChange={() => toggle(permission.name)}/><span><i/>{pretty(permission.name)}</span></label>)}</div></div>)}</div></form>
        </Modal>
        <Modal variant="confirm" open={!!deleting} onClose={() => setDeleting(null)} title="Delete Role" subtitle="Are you sure you want to delete role?" footer={<><button className="btn btn-cancel" onClick={() => setDeleting(null)}>Cancel</button><button className="btn btn-delete-confirm" onClick={() => deleting && remove.mutate(deleting.id)} disabled={remove.isPending}>Yes Delete</button></>}><></></Modal>
    </>;
}
