import { FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { roleApi } from "../../services/role";
import { IRole } from "../../types";

/** State and save mutation for the create / edit role modal. */
export function useRoleForm() {
    const client = useQueryClient();
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<IRole | null>(null);
    const [name, setName] = useState("");
    const [selected, setSelected] = useState<string[]>([]);

    const close = () => { setModalOpen(false); setEditing(null); setName(""); setSelected([]); };
    const openCreate = () => { setEditing(null); setName(""); setSelected([]); setModalOpen(true); };
    const openEdit = (role: IRole) => {
        setEditing(role);
        setName(role.name);
        setSelected(role.permissions?.map(permission => permission.name) || []);
        setModalOpen(true);
    };
    const save = useMutation({
        mutationFn: async () => {
            const roleResponse: any = editing ? await roleApi.update(editing.id, { name, guard_name: "web" }) : await roleApi.create({ name, guard_name: "web" });
            const id = editing?.id || roleResponse?.data?.id || roleResponse?.id;
            if (id) await roleApi.assignPermissions(id, selected);
            return id as number | undefined;
        },
        onSuccess: () => {
            toast.success(editing ? "Role updated" : "Role created");
            client.invalidateQueries({ queryKey: ["roles"] });
            client.invalidateQueries({ queryKey: ["auth"] });
            close();
        },
        onError: (error: any) => toast.error(error?.message || "Could not save role"),
    });
    const toggle = (permission: string) => setSelected(current => current.includes(permission) ? current.filter(item => item !== permission) : [...current, permission]);
    const submit = (event: FormEvent) => { event.preventDefault(); if (!name.trim()) return; save.mutate(); };
    const roleDirty = !editing || name !== editing.name
        || [...selected].sort().join("|") !== (editing.permissions?.map(permission => permission.name) || []).sort().join("|");

    return { modalOpen, editing, name, setName, selected, setSelected, close, openCreate, openEdit, save, toggle, submit, roleDirty };
}

export type RoleFormState = ReturnType<typeof useRoleForm>;
