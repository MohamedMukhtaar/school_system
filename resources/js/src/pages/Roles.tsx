import DeleteDialog from "../components/DeleteDialog";
import axiosInstance from "../utils/axios";
import { FormEvent, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { roleApi } from "../services/role";
import { IPermission, IRole } from "../types";
import { usePermission } from "../hooks/usePermission";
import PageHeader from "../components/PageHeader";
import Modal from "../components/Modal";
import Icon from "../components/Icon";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import { SettingsHead, SettingsTabs, Tag, shortDate, useActor } from "./settings/settingsKit";

const pretty = (value: string) => value.replace(/\b\w/g, char => char.toUpperCase());
const sentence = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const isAdmin = (role?: IRole | null) => role?.name.toLowerCase() === "admin";

/** Matrix columns; a permission is "<verb> <module>", e.g. "edit students". */
const ACTIONS = ["view", "create", "edit", "delete", "manage"] as const;
type Module = { name: string; cells: Partial<Record<(typeof ACTIONS)[number], string>> };

type RoleRow = { id: string; role: IRole; name: string; created: string; user: string };

export default function Roles({ embedded = false }: { embedded?: boolean }) {
    const client = useQueryClient();
    const { hasPermission } = usePermission();
    const actor = useActor();
    const view = useRef<RoleRow[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<IRole | null>(null);
    const [deleting, setDeleting] = useState<IRole | null>(null);
    const [name, setName] = useState("");
    const [selected, setSelected] = useState<string[]>([]);
    const [tab, setTab] = useState<"roles" | "permissions">("roles");
    const [catalogSearch, setCatalogSearch] = useState("");
    const [managingRole, setManagingRole] = useState<IRole | null>(null);
    const [checked, setChecked] = useState<Set<string>>(new Set());
    const [checkedBase, setCheckedBase] = useState("");
    const [matrixSearch, setMatrixSearch] = useState("");

    const roles = useQuery({ queryKey: ["roles"], queryFn: () => roleApi.getAll({ per_page: 100, sort_by: "name", sort_direction: "asc" }) });
    const permissions = useQuery({ queryKey: ["permissions"], queryFn: () => roleApi.getAvailablePermissions() });

    // permissions grouped by module ("view students" → module "students")
    const groups = useMemo(() => {
        const result: Record<string, IPermission[]> = {};
        (permissions.data || []).forEach(permission => { const group = permission.name.split(" ").slice(1).join(" ") || "general"; (result[group] ||= []).push(permission); });
        return result;
    }, [permissions.data]);
    const modules = useMemo<Module[]>(() => Object.entries(groups).map(([module, items]) => {
        const cells: Module["cells"] = {};
        items.forEach(permission => { const verb = permission.name.split(" ")[0] as (typeof ACTIONS)[number]; if (ACTIONS.includes(verb)) cells[verb] = permission.name; });
        return { name: module, cells };
    }).filter(module => Object.keys(module.cells).length), [groups]);
    const matrixNames = useMemo(() => modules.flatMap(module => Object.values(module.cells) as string[]), [modules]);

    const rows = useMemo<RoleRow[]>(() => (roles.data?.data || []).map(role => ({ id: String(role.id), role, name: pretty(role.name), created: role.created_at || "", user: (role as { created_by_name?: string }).created_by_name || "System" })), [roles.data]);

    /* ---------------- create / edit role ---------------- */
    const close = () => { setModalOpen(false); setEditing(null); setName(""); setSelected([]); };
    const openCreate = () => { setEditing(null); setName(""); setSelected([]); setModalOpen(true); };
    const openEdit = (role: IRole) => { setEditing(role); setName(role.name); setSelected(role.permissions?.map(permission => permission.name) || []); setModalOpen(true); };
    const save = useMutation({
        mutationFn: async () => {
            const roleResponse: any = editing ? await roleApi.update(editing.id, { name, guard_name: "web" }) : await roleApi.create({ name, guard_name: "web" });
            const id = editing?.id || roleResponse?.data?.id || roleResponse?.id;
            if (id) await roleApi.assignPermissions(id, selected);
            return id as number | undefined;
        },
        onSuccess: () => { toast.success(editing ? "Role updated" : "Role created"); client.invalidateQueries({ queryKey: ["roles"] }); close(); },
        onError: (error: any) => toast.error(error?.message || "Could not save role"),
    });
    const remove = useMutation({
        mutationFn: ({ id, reason }: { id: number; name: string; reason: string }) => axiosInstance.delete(`/roles/${id}`, { data: { reason } }),
        onSuccess: () => { toast.success("Role deleted"); client.invalidateQueries({ queryKey: ["roles"] }); setDeleting(null); },
        onError: (error: any) => toast.error(error?.message || "Could not delete role"),
    });
    const toggle = (permission: string) => setSelected(current => current.includes(permission) ? current.filter(item => item !== permission) : [...current, permission]);
    const submit = (event: FormEvent) => { event.preventDefault(); if (!name.trim()) return; save.mutate(); };
    const roleDirty = !editing || name !== editing.name || [...selected].sort().join("|") !== (editing.permissions?.map(permission => permission.name) || []).sort().join("|");

    /* ---------------- permission matrix ---------------- */
    const key = (set: Set<string>) => [...set].sort().join("|");
    const openMatrix = (role: IRole) => {
        const next = new Set(isAdmin(role) ? matrixNames : (role.permissions || []).map(permission => permission.name).filter(item => matrixNames.includes(item)));
        setChecked(next); setCheckedBase(key(next)); setMatrixSearch(""); setManagingRole(role);
    };
    const locked = isAdmin(managingRole);
    const setMany = (names: string[], on: boolean) => {
        if (locked) return void toast.info("Admin always has every permission");
        setChecked(current => { const next = new Set(current); names.forEach(item => on ? next.add(item) : next.delete(item)); return next; });
    };
    const visibleModules = modules.filter(module => pretty(module.name).toLowerCase().includes(matrixSearch.trim().toLowerCase()));
    const visibleNames = visibleModules.flatMap(module => Object.values(module.cells) as string[]);
    const allVisibleChecked = visibleNames.length > 0 && visibleNames.every(item => checked.has(item));
    const saveMatrix = async () => {
        if (!managingRole) return;
        // keep any permissions the matrix cannot show (other verbs) exactly as they were
        const untouched = (managingRole.permissions || []).map(permission => permission.name).filter(item => !matrixNames.includes(item));
        try {
            await roleApi.assignPermissions(managingRole.id, [...untouched, ...checked]);
            toast.success(`Permissions saved for ${pretty(managingRole.name)}`);
            client.invalidateQueries({ queryKey: ["roles"] });
            setManagingRole(null);
        } catch (error: any) { toast.error(error?.message || "Could not save permissions"); }
    };

    const columns: Column<RoleRow>[] = [
        { key: "name", header: "Role" },
        { key: "created", header: "Created Date", value: row => row.created, render: row => row.created ? shortDate(row.created) : "—" },
        { key: "status", header: "Status", value: () => "Active", render: () => <Tag value="ACTIVE"/> },
        { key: "user", header: "User" },
    ];
    const catalogQuery = catalogSearch.trim().toLowerCase();
    const catalog = Object.entries(groups).map(([group, items]) => [group, pretty(group).toLowerCase().includes(catalogQuery) ? items : items.filter(permission => permission.name.toLowerCase().includes(catalogQuery))] as const).filter(([, items]) => items.length);

    if (managingRole) return <div className="set-page role-matrix-page">
        <div className="set-head">
            <div><h2>Permission</h2><p>Manage permissions for <b>{pretty(managingRole.name)}</b></p></div>
            <div className="set-head-tools">
                <button className="btn btn-outline-dark" onClick={() => setManagingRole(null)}><Icon name="arrowLeft" size={15}/> Back to Roles</button>
                <button className="btn btn-primary" onClick={saveMatrix} disabled={locked || key(checked) === checkedBase}>Save Permissions</button>
            </div>
        </div>
        <section className="panel set-matrix">
            <div className="set-matrix-toolbar">
                <div className="set-matrix-left">
                    <div className="table-search"><Icon name="search" size={16}/><input value={matrixSearch} onChange={e => setMatrixSearch(e.target.value)} placeholder="Search permissions" aria-label="Search permissions"/></div>
                    <label className="set-check"><input type="checkbox" checked={allVisibleChecked} disabled={locked} onChange={() => setMany(visibleNames, !allVisibleChecked)}/> Check all</label>
                </div>
                <span>Role: <b>{pretty(managingRole.name)}</b></span>
            </div>
            {locked && <div className="set-note"><Icon name="shield" size={16}/> The Admin role always has every permission and cannot be changed.</div>}
            <div className="table-wrap"><table>
                <thead><tr><th>Menu</th><th>Allow All</th>{ACTIONS.map(action => <th key={action}>{sentence(action)}</th>)}</tr></thead>
                <tbody>
                    {visibleModules.map(module => {
                        const names = Object.values(module.cells) as string[];
                        const all = names.every(item => checked.has(item));
                        return <tr key={module.name}>
                            <td>{pretty(module.name)}</td>
                            <td><input type="checkbox" aria-label={`Allow all ${module.name}`} checked={all} disabled={locked} onChange={() => setMany(names, !all)}/></td>
                            {ACTIONS.map(action => { const permission = module.cells[action]; return <td key={action}>{permission ? <input type="checkbox" aria-label={permission} checked={checked.has(permission)} disabled={locked} onChange={() => setMany([permission], !checked.has(permission))}/> : <span className="set-dash">—</span>}</td>; })}
                        </tr>;
                    })}
                    {!visibleModules.length && <tr><td colSpan={ACTIONS.length + 2} className="dt-empty"><b>{permissions.isLoading ? "Loading permissions…" : "No modules match your search."}</b></td></tr>}
                </tbody>
            </table></div>
        </section>
    </div>;

    return <div className={embedded ? "set-page" : ""}>
        {!embedded && <PageHeader title="Roles & Permissions" description="Create roles and control access across the school system." actionLabel={hasPermission("create roles") ? "Add Role" : undefined} onAction={openCreate}/>}
        {embedded && <SettingsTabs tabs={[{ id: "roles", label: "Roles" }, { id: "permissions", label: "Permissions" }]} active={tab} onChange={setTab}/>}

        {(!embedded || tab === "roles") && <>
            {embedded && <SettingsHead title="Roles & Permission" subtitle="Manage your roles" sheet={() => sheetFromColumns(columns, view.current)} onRefresh={() => { roles.refetch(); toast.success("Roles refreshed"); }} collapsed={collapsed} onCollapse={() => setCollapsed(!collapsed)}>
                {hasPermission("create roles") && <button className="btn btn-primary" onClick={openCreate}><Icon name="plus" size={16}/> Add Role</button>}
            </SettingsHead>}
            {!collapsed && (roles.isError ? <section className="panel"><div className="table-state error">Unable to load roles. <button className="text-button" onClick={() => roles.refetch()}>Try again</button></div></section>
                : <DataTable rows={rows} columns={columns} title="Roles" viewRef={view} searchPlaceholder="Search roles & permission" emptyText={roles.isLoading ? "Loading roles…" : "No roles found."}
                    actions={row => <>
                        <button title="Manage permissions" onClick={() => openMatrix(row.role)}><Icon name="shield" size={15}/></button>
                        <button title="Edit role" onClick={() => openEdit(row.role)}><Icon name="edit" size={15}/></button>
                        <button title={isAdmin(row.role) ? "Admin role cannot be deleted" : "Delete role"} disabled={isAdmin(row.role)} className="danger" onClick={() => !isAdmin(row.role) && setDeleting(row.role)}><Icon name="delete" size={15}/></button>
                    </>}/>)}
        </>}

        {embedded && tab === "permissions" && <>
            <div className="set-head">
                <div><h2>Permissions</h2><p>Available access rules grouped by module</p></div>
                <div className="table-search set-head-search"><Icon name="search" size={16}/><input value={catalogSearch} onChange={e => setCatalogSearch(e.target.value)} placeholder="Search permissions" aria-label="Search permissions"/></div>
            </div>
            <div className="set-catalog">
                {catalog.map(([group, items]) => <section key={group}>
                    <h3><Icon name="roles" size={15}/>{pretty(group)}</h3>
                    <div>{items.map(permission => <p key={permission.id}><Icon name="check" size={10}/>{sentence(permission.name)}</p>)}</div>
                </section>)}
                {!catalog.length && <p className="set-empty">{permissions.isLoading ? "Loading permissions…" : "No permissions match your search."}</p>}
            </div>
        </>}

        <Modal open={modalOpen} onClose={close} title={editing ? "Edit Role" : "Create Role"} size="wide" footer={<><button className="btn btn-cancel" onClick={close}>Cancel</button><button className="btn btn-primary" form="role-form" disabled={save.isPending || !roleDirty || !name.trim()}>{save.isPending ? "Saving..." : "Save Role"}</button></>}>
            <form id="role-form" className="clean-form" onSubmit={submit}>
                <label className="field"><span>Role Name <i>*</i></span><input required value={name} onChange={e => setName(e.target.value)} disabled={isAdmin(editing)}/></label>
                <div className="permissions-heading"><div><h3>Permissions</h3><p>Select what users with this role can access.</p></div><button type="button" className="text-button" onClick={() => setSelected(selected.length === permissions.data?.length ? [] : (permissions.data || []).map(item => item.name))}>{selected.length === permissions.data?.length ? "Clear all" : "Select all"}</button></div>
                <div className="permission-groups">{Object.entries(groups).map(([group, items]) => <div className="permission-group" key={group}><h4>{pretty(group)}</h4><div>{items.map(permission => <label className="check-row" key={permission.id}><input type="checkbox" checked={selected.includes(permission.name)} onChange={() => toggle(permission.name)}/><span><i/>{pretty(permission.name)}</span></label>)}</div></div>)}</div>
            </form>
        </Modal>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete Role" message={`Are you sure you want to delete ${deleting ? pretty(deleting.name) : "this role"}?`} pending={remove.isPending} onDelete={reason => deleting && remove.mutate({ id: deleting.id, name: deleting.name, reason })}/>
    </div>;
}
