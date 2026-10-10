import { MutableRefObject } from "react";
import DataTable from "../../components/DataTable";
import Icon from "../../components/Icon";
import { IRole } from "../../types";
import { roleColumns } from "./rolesColumns";
import { RoleRow, isAdmin } from "./roleUtils";

type Props = {
    rows: RoleRow[];
    viewRef: MutableRefObject<RoleRow[]>;
    isError: boolean;
    isLoading: boolean;
    onRetry: () => void;
    onManage: (role: IRole) => void;
    onEdit: (role: IRole) => void;
    onDelete: (role: IRole) => void;
};

/** Roles data table with manage / edit / delete row actions (or the load-error panel). */
export default function RolesTable({ rows, viewRef, isError, isLoading, onRetry, onManage, onEdit, onDelete }: Props) {
    if (isError) return <section className="panel">
        <div className="table-state error">Unable to load roles. <button className="text-button" onClick={onRetry}>Try again</button></div>
    </section>;

    return <DataTable rows={rows} columns={roleColumns} title="Roles" viewRef={viewRef} searchPlaceholder="Search roles & permission" emptyText={isLoading ? "Loading roles…" : "No roles found."}
        actions={row => <>
            <button title="Manage permissions" onClick={() => onManage(row.role)}><Icon name="shield" size={15}/></button>
            <button title="Edit role" onClick={() => onEdit(row.role)}><Icon name="edit" size={15}/></button>
            <button title={isAdmin(row.role) ? "Admin role cannot be deleted" : "Delete role"} disabled={isAdmin(row.role)} className="danger" onClick={() => !isAdmin(row.role) && onDelete(row.role)}><Icon name="delete" size={15}/></button>
        </>}/>;
}
