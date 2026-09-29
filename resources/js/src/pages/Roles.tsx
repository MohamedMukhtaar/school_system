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

export default function Roles({ embedded = false }: { embedded?: boolean }) {
    const client = useQueryClient();
    const { hasPermission } = usePermission();
    const [search, setSearch] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<IRole | null>(null);
    const [deleting, setDeleting] = useState<IRole | null>(null);
    const [name, setName] = useState("");
    const [selected, setSelected] = useState<string[]>([]);
    const [embeddedTab, setEmbeddedTab] = useState<"roles" | "permissions">("roles");
    const [managingRole, setManagingRole] = useState<IRole | null>(null);
    const [matrix, setMatrix] = useState<Record<string, string[]>>({});
    const roles = useQuery({ queryKey: ["roles"], queryFn: () => roleApi.getAll({ per_page: 100, sort_by: "name", sort_direction: "asc" }) });
    const permissions = useQuery({ queryKey: ["permissions"], queryFn: () => roleApi.getAvailablePermissions() });
    const filtered = useMemo(() => (roles.data?.data || []).filter(role => role.name.toLowerCase().includes(search.toLowerCase())), [roles.data, search]);
    const groups = useMemo(() => { const result: Record<string, typeof permissions.data> = {}; (permissions.data || []).forEach(permission => { const group = permission.name.split(" ").slice(1).join(" ") || "general"; (result[group] ||= []).push(permission); }); return result; }, [permissions.data]);
    const permissionActions = ["Allow All","Read","Write","Create","Delete","Import","Export"];
    const verbAction: Record<string,string> = {view:"Read",edit:"Write",create:"Create",delete:"Delete",manage:"Write"};

    const close = () => { setModalOpen(false); setEditing(null); setName(""); setSelected([]); };
    const openCreate = () => { setEditing(null); setName(""); setSelected([]); setModalOpen(true); };
    const openEdit = (role: IRole) => { setEditing(role); setName(role.name); setSelected(role.permissions?.map(permission => permission.name) || []); setModalOpen(true); };
    const save = useMutation({ mutationFn: async () => { const roleResponse: any = editing ? await roleApi.update(editing.id, {name, guard_name: "web"}) : await roleApi.create({name, guard_name: "web"}); const id = editing?.id || roleResponse?.data?.id || roleResponse?.id; if (id) await roleApi.assignPermissions(id, selected); }, onSuccess: () => { toast.success(editing ? "Role updated" : "Role created"); client.invalidateQueries({queryKey:["roles"]}); close(); }, onError: (error: any) => toast.error(error?.message || "Could not save role") });
    const remove = useMutation({ mutationFn: (id: number) => roleApi.delete(id), onSuccess: () => { toast.success("Role deleted"); client.invalidateQueries({queryKey:["roles"]}); setDeleting(null); }, onError: (error: any) => toast.error(error?.message || "Could not delete role") });
    const toggle = (permission: string) => setSelected(current => current.includes(permission) ? current.filter(item => item !== permission) : [...current, permission]);
    const submit = (event: FormEvent) => { event.preventDefault(); save.mutate(); };
    const openPermissionMatrix = (role: IRole) => {
        const next: Record<string,string[]> = {};
        Object.keys(groups).forEach(group => {
            if (role.name.toLowerCase() === "admin") {
                next[group] = [...permissionActions];
                return;
            }
            const actions = (role.permissions || []).filter(permission => permission.name.endsWith(group)).map(permission => verbAction[permission.name.split(" ")[0]]).filter(Boolean);
            next[group] = Array.from(new Set(actions));
            if (next[group].length >= 4) next[group].push("Allow All");
        });
        setMatrix(next); setManagingRole(role);
    };
    const toggleMatrix = (module:string, action:string) => { if(managingRole?.name.toLowerCase()==="admin") return toast.info("Admin always has all permissions"); setMatrix(current => { const values=current[module]||[]; if(action==="Allow All") return {...current,[module]:values.includes(action)?[]:[...permissionActions]}; const updated=values.includes(action)?values.filter(item=>item!==action):[...values,action]; return {...current,[module]:updated.filter(item=>item!=="Allow All")}; }); };
    const saveMatrix = async () => {
        if(!managingRole) return;
        const names=(permissions.data||[]).filter(permission=>{const parts=permission.name.split(" ");const action=verbAction[parts[0]];const module=parts.slice(1).join(" ");return action&&matrix[module]?.includes(action)}).map(permission=>permission.name);
        try{await roleApi.assignPermissions(managingRole.id,names);toast.success("Role permissions updated");client.invalidateQueries({queryKey:["roles"]});setManagingRole(null)}catch(error:any){toast.error(error?.message||"Could not save permissions")}
    };

    return <>
        {!embedded && <PageHeader title="Roles & Permissions" description="Create roles and control access across the school system." actionLabel={hasPermission("create roles") ? "Add Role" : undefined} onAction={openCreate}/>} 
        {embedded && !managingRole && <div className="embedded-role-header"><div><div className="role-tabs"><button className={embeddedTab==="roles"?"active":""} onClick={()=>setEmbeddedTab("roles")}>Roles</button><button className={embeddedTab==="permissions"?"active":""} onClick={()=>setEmbeddedTab("permissions")}>Permissions</button></div><h2>{embeddedTab==="roles"?"Roles & Permissions":"Permissions"}</h2><p>{embeddedTab==="roles"?"Manage school roles and access permissions":"Available access rules grouped by school module"}</p></div>{embeddedTab==="roles"&&hasPermission("create roles") && <button className="btn btn-primary" onClick={openCreate}><Icon name="plus" size={17}/> Add Role</button>}</div>}
        {managingRole?<div className="role-permission-page"><div className="permission-page-head"><div><h2>Permission</h2><p>Manage permissions for {pretty(managingRole.name)}</p></div><div><button className="btn btn-light" onClick={()=>setManagingRole(null)}>← Back to Roles</button><button className="btn btn-primary" onClick={saveMatrix}>Save Permissions</button></div></div><section className="panel permission-matrix"><div className="permission-matrix-toolbar"><div className="table-search"><Icon name="search" size={17}/><input placeholder="Search modules"/></div><span>Role: <b>{pretty(managingRole.name)}</b></span></div><div className="table-wrap"><table><thead><tr><th>Modules</th>{permissionActions.map(action=><th key={action}>{action}</th>)}</tr></thead><tbody>{Object.keys(groups).map(module=><tr key={module}><td>{pretty(module)}</td>{permissionActions.map(action=><td key={action}><input type="checkbox" checked={(matrix[module]||[]).includes(action)} onChange={()=>toggleMatrix(module,action)}/></td>)}</tr>)}</tbody></table></div></section></div>:<>
        {(!embedded || embeddedTab==="roles")&&<section className="panel template-datatable roles-reference-table"><div className="panel-toolbar"><div className="table-search"><Icon name="search" size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"/></div><div className="table-tools"><select><option>Status</option><option>Active</option><option>Inactive</option></select></div></div>
            <div className="table-wrap"><table><thead><tr><th><input type="checkbox"/></th><th>Role</th><th>Created Date</th><th>Status</th><th></th></tr></thead><tbody>
                {roles.isLoading ? <tr><td colSpan={5}><div className="table-state"><span className="spinner"/>Loading roles...</div></td></tr> : roles.isError ? <tr><td colSpan={5}><div className="table-state error">Unable to load roles.</div></td></tr> : filtered.length === 0 ? <tr><td colSpan={5}><div className="table-state">No roles found.</div></td></tr> : filtered.map(role => <tr key={role.id}><td><input type="checkbox"/></td><td>{pretty(role.name)}</td><td>{role.created_at ? new Intl.DateTimeFormat("en", {dateStyle:"medium"}).format(new Date(role.created_at)) : "—"}</td><td><span className="status-pill"><i/> Active</span></td><td><div className="row-actions"><button title="Manage permissions" onClick={()=>openPermissionMatrix(role)}><Icon name="shield" size={16}/></button><button title="Edit role" onClick={() => openEdit(role)}><Icon name="edit" size={16}/></button><button title={role.name.toLowerCase()==="admin"?"Admin role cannot be deleted":"Delete role"} disabled={role.name.toLowerCase()==="admin"} className="danger" onClick={() => role.name.toLowerCase()!=="admin"&&setDeleting(role)}><Icon name="delete" size={16}/></button></div></td></tr>)}
            </tbody></table></div><div className="datatable-footer"><div>Row Per Page <select><option>10</option><option>25</option></select> Entries</div><div className="circle-pagination"><button>‹</button><b>1</b><button>›</button></div></div>
        </section>}
        {embedded&&embeddedTab==="permissions"&&<div className="permission-catalog">{Object.entries(groups).map(([group,items])=><section key={group}><h3><span>◉</span>{pretty(group)}</h3><div>{items?.map(permission=><p key={permission.id}><i>✓</i>{permission.name}</p>)}</div></section>)}</div>}</>}
        <Modal open={modalOpen} onClose={close} title={editing ? "Edit Role" : "Create Role"} size="wide" footer={<><button className="btn btn-cancel" onClick={close}>Cancel</button><button className="btn btn-primary" form="role-form" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save Role"}</button></>}>
            <form id="role-form" className="clean-form" onSubmit={submit}><label className="field"><span>Role Name <i>*</i></span><input required value={name} onChange={e => setName(e.target.value)}/></label><div className="permissions-heading"><div><h3>Permissions</h3><p>Select what users with this role can access.</p></div><button type="button" className="text-button" onClick={() => setSelected(selected.length === permissions.data?.length ? [] : (permissions.data || []).map(item => item.name))}>{selected.length === permissions.data?.length ? "Clear all" : "Select all"}</button></div><div className="permission-groups">{Object.entries(groups).map(([group, items]) => <div className="permission-group" key={group}><h4>{pretty(group)}</h4><div>{items?.map(permission => <label className="check-row" key={permission.id}><input type="checkbox" checked={selected.includes(permission.name)} onChange={() => toggle(permission.name)}/><span><i/>{pretty(permission.name)}</span></label>)}</div></div>)}</div></form>
        </Modal>
        <Modal variant="confirm" open={!!deleting} onClose={() => setDeleting(null)} title="Delete Role" subtitle="Are you sure you want to delete role?" footer={<><button className="btn btn-cancel" onClick={() => setDeleting(null)}>Cancel</button><button className="btn btn-delete-confirm" onClick={() => deleting && remove.mutate(deleting.id)} disabled={remove.isPending}>Yes Delete</button></>}><></></Modal>
    </>;
}
