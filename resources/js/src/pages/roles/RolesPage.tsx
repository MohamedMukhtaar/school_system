import { useRef, useState } from "react";
import { toast } from "sonner";
import { IRole } from "../../types";
import { usePermission } from "../../hooks/usePermission";
import PageHeader from "../../components/PageHeader";
import Icon from "../../components/Icon";
import { sheetFromColumns } from "../../components/DataTable";
import { SettingsHead, SettingsTabs, useActor } from "../settings/settingsKit";
import { RoleRow } from "./roleUtils";
import { roleColumns } from "./rolesColumns";
import { useRolesData } from "./useRolesData";
import { useRoleForm } from "./useRoleForm";
import RolesTable from "./RolesTable";
import PermissionCatalog from "./PermissionCatalog";
import PermissionMatrix from "./PermissionMatrix";
import RoleFormModal from "./RoleFormModal";
import DeleteRoleDialog from "./DeleteRoleDialog";

export default function Roles({ embedded = false }: { embedded?: boolean }) {
    const { hasPermission } = usePermission();
    useActor();
    const view = useRef<RoleRow[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [deleting, setDeleting] = useState<IRole | null>(null);
    const [tab, setTab] = useState<"roles" | "permissions">("roles");
    const [catalogSearch, setCatalogSearch] = useState("");
    const [managingRole, setManagingRole] = useState<IRole | null>(null);

    const { roles, permissions, groups, modules, matrixNames, rows } = useRolesData();
    const form = useRoleForm();

    if (managingRole) return <PermissionMatrix key={managingRole.id} role={managingRole} modules={modules} matrixNames={matrixNames} loading={permissions.isLoading} onClose={() => setManagingRole(null)}/>;

    return <div className={embedded ? "set-page" : ""}>
        {!embedded && <PageHeader title="Roles & Permissions" description="Create roles and control access across the school system." actionLabel={hasPermission("create roles") ? "Add Role" : undefined} onAction={form.openCreate}/>}
        {embedded && <SettingsTabs tabs={[{ id: "roles", label: "Roles" }, { id: "permissions", label: "Permissions" }]} active={tab} onChange={setTab}/>}

        {(!embedded || tab === "roles") && <>
            {embedded && <SettingsHead title="Roles & Permission" subtitle="Manage your roles"
                sheet={() => sheetFromColumns(roleColumns, view.current)}
                onRefresh={() => { roles.refetch(); toast.success("Roles refreshed"); }}
                collapsed={collapsed} onCollapse={() => setCollapsed(!collapsed)}>
                {hasPermission("create roles") && <button className="btn btn-primary" onClick={form.openCreate}><Icon name="plus" size={16}/> Add Role</button>}
            </SettingsHead>}
            {!collapsed && <RolesTable rows={rows} viewRef={view} isError={roles.isError} isLoading={roles.isLoading}
                onRetry={() => roles.refetch()} onManage={setManagingRole} onEdit={form.openEdit} onDelete={setDeleting}/>}
        </>}

        {embedded && tab === "permissions" && <PermissionCatalog groups={groups} search={catalogSearch} onSearch={setCatalogSearch} loading={permissions.isLoading}/>}

        <RoleFormModal form={form} permissions={permissions.data} groups={groups}/>
        <DeleteRoleDialog role={deleting} onClose={() => setDeleting(null)}/>
    </div>;
}
