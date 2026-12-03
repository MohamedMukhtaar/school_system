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
import { useT } from "../../lib/i18n";
import { useUserForm } from "./useUserForm";
import { useResetPassword } from "./useResetPassword";
import UserDetails from "./UserDetails";
import UsersTable from "./UsersTable";
import UserFormModal from "./UserFormModal";
import ResetPasswordModal from "./ResetPasswordModal";
import Icon from "../../components/Icon";
import ModuleTabs from "../../components/ModuleTabs";

const USER_TABS = [
    { id: "all", label: "All Users", icon: "users" },
    { id: "teachers", label: "Teachers", icon: "teacher" },
    { id: "students", label: "Students", icon: "student" },
    { id: "parents", label: "Parents", icon: "parent" },
    { id: "finance", label: "Finance", icon: "money" },
    { id: "others", label: "Other Users", icon: "user" },
] as const;

type UserCategory = typeof USER_TABS[number]["id"];

export default function Users() {
    const client = useQueryClient();
    const { hasPermission } = usePermission();
    const { tr } = useT();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState<UserCategory>("all");
    const [viewing, setViewing] = useState<IUser | null>(null);
    const [deleting, setDeleting] = useState<IUser | null>(null);
    const userForm = useUserForm();
    const reset = useResetPassword();

    const users = useQuery({ queryKey: ["users", category, page, query], queryFn: () => userApi.getAll({ page, per_page: 10, category, search_term: query || undefined, search_fields: "name,email,username", sort_by: "created_at", sort_direction: "desc" } as any) });
    const roles = useQuery({ queryKey: ["roles-options"], queryFn: () => roleApi.getAll({ per_page: 100, sort_by: "name", sort_direction: "asc" }) });
    const records = users.data?.data || [];

    const remove = useMutation({
        mutationFn: ({ id, reason }: { id: number; name: string; reason: string }) => axiosInstance.delete(`/users/${id}`, { data: { reason } }),
        onSuccess: () => { toast.success("User moved to trash"); client.invalidateQueries({ queryKey: ["users"] }); setDeleting(null); },
        onError: (error: any) => toast.error(error?.message || "Could not delete user"),
    });

    const changeAccess = useMutation({
        mutationFn: (user: IUser) => userApi.update(user.id, { status: user.status === "active" ? "inactive" : "active" }),
        onSuccess: (_response, user) => {
            toast.success(user.status === "active" ? `${user.name} was deactivated` : `${user.name} was activated`);
            client.invalidateQueries({ queryKey: ["users"] });
        },
        onError: (error: any) => toast.error(error?.message || "Could not change account access"),
    });

    const provision = useMutation({
        mutationFn: () => axiosInstance.post("/users/provision-missing"),
        onSuccess: response => {
            toast.success(response.data?.message || "Missing user accounts were generated");
            client.invalidateQueries({ queryKey: ["users"] });
        },
        onError: (error: any) => toast.error(error?.message || "Could not generate accounts"),
    });

    if (viewing) return <UserDetails user={viewing} onBack={() => setViewing(null)}/>;

    return <>
        <ModuleTabs group="system-administration"/>
        <PageHeader title="Users" description="Manage staff accounts, roles, and account access." actionLabel={hasPermission("create users") ? "Add User" : undefined} onAction={userForm.openCreate}/>
        <section className="user-account-tools">
            <div><b>Automatic portal accounts</b><span>Teacher, student and parent logins use their name plus a short number. New accounts start inactive; set a password, then activate them when ready.</span></div>
            {hasPermission("create users") && <button className="btn btn-light" onClick={() => provision.mutate()} disabled={provision.isPending}><Icon name="refresh" size={15}/>{provision.isPending ? tr("Syncing...") : tr("Sync Portal Accounts")}</button>}
        </section>
        <nav className="user-category-tabs" aria-label="User categories">
            {USER_TABS.map(tab => <button key={tab.id} type="button" className={category === tab.id ? "active" : ""} onClick={() => { setCategory(tab.id); setPage(1); }}><Icon name={tab.icon} size={16}/><span>{tr(tab.label)}</span></button>)}
        </nav>
        <UsersTable records={records} isLoading={users.isLoading} isError={users.isError}
            page={page} lastPage={users.data?.last_page || 1}
            canEdit={hasPermission("edit users")} canDelete={hasPermission("delete users")}
            search={search} onSearchChange={setSearch}
            onSearch={value => { setPage(1); setQuery(value); }} onPage={setPage}
            onReset={reset.resetPassword} onToggleLock={changeAccess.mutate} onEdit={userForm.openEdit} onDelete={setDeleting}/>
        <UserFormModal state={userForm} roles={roles.data?.data}/>
        <ResetPasswordModal state={reset}/>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete User"
            message={`Are you sure you want to delete ${deleting?.name || "this user"}?`}
            pending={remove.isPending}
            onDelete={reason => deleting && remove.mutate({ id: deleting.id, name: deleting.name, reason })}/>
    </>;
}
