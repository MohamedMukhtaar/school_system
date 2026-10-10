import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import DeleteDialog from "../../components/DeleteDialog";
import PageHeader from "../../components/PageHeader";
import axiosInstance from "../../utils/axios";
import { userApi } from "../../services/user";
import { roleApi } from "../../services/role";
import { IUser } from "../../types";
import { usePermission } from "../../hooks/usePermission";
import { useUserForm } from "./useUserForm";
import { useResetPassword } from "./useResetPassword";
import UserDetails from "./UserDetails";
import UsersTable from "./UsersTable";
import UserFormModal from "./UserFormModal";
import ResetPasswordModal from "./ResetPasswordModal";

export default function Users() {
    const client = useQueryClient();
    const { hasPermission } = usePermission();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [viewing, setViewing] = useState<IUser | null>(null);
    const [deleting, setDeleting] = useState<IUser | null>(null);
    const [lockedUsers, setLockedUsers] = useState<Set<number>>(new Set());
    const userForm = useUserForm();
    const reset = useResetPassword();

    const users = useQuery({ queryKey: ["users", page, query], queryFn: () => userApi.getAll({ page, per_page: 10, search_term: query || undefined, search_fields: "name,email", sort_by: "created_at", sort_direction: "desc" }) });
    const roles = useQuery({ queryKey: ["roles-options"], queryFn: () => roleApi.getAll({ per_page: 100, sort_by: "name", sort_direction: "asc" }) });
    const records = users.data?.data || [];

    const remove = useMutation({
        mutationFn: ({ id, reason }: { id: number; name: string; reason: string }) => axiosInstance.delete(`/users/${id}`, { data: { reason } }),
        onSuccess: () => { toast.success("User moved to trash"); client.invalidateQueries({ queryKey: ["users"] }); setDeleting(null); },
        onError: (error: any) => toast.error(error?.message || "Could not delete user"),
    });

    const toggleLock = (user: IUser) => setLockedUsers(current => {
        const next = new Set(current);
        if (next.has(user.id)) { next.delete(user.id); toast.success(`${user.name} unlocked and activated`); }
        else { next.add(user.id); toast.success(`${user.name} locked and deactivated`); }
        return next;
    });

    if (viewing) return <UserDetails user={viewing} onBack={() => setViewing(null)}/>;

    return <>
        <PageHeader title="Users" description="Manage staff accounts, roles, and account access." actionLabel={hasPermission("create users") ? "Add User" : undefined} onAction={userForm.openCreate}/>
        <UsersTable records={records} isLoading={users.isLoading} isError={users.isError}
            page={page} lastPage={users.data?.last_page || 1} lockedUsers={lockedUsers}
            canEdit={hasPermission("edit users")} canDelete={hasPermission("delete users")}
            search={search} onSearchChange={setSearch}
            onSearch={value => { setPage(1); setQuery(value); }} onPage={setPage}
            onReset={reset.resetPassword} onToggleLock={toggleLock} onEdit={userForm.openEdit} onDelete={setDeleting}/>
        <UserFormModal state={userForm} roles={roles.data?.data}/>
        <ResetPasswordModal state={reset}/>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete User"
            message={`Are you sure you want to delete ${deleting?.name || "this user"}?`}
            pending={remove.isPending}
            onDelete={reason => deleting && remove.mutate({ id: deleting.id, name: deleting.name, reason })}/>
    </>;
}
