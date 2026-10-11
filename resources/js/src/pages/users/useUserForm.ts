import { ChangeEvent, FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { userApi } from "../../services/user";
import { IUser } from "../../types";
import { UserForm, emptyForm, formFromUser } from "./userForm";
import { uploadPhotoFile } from "../entity/helpers";

/** State and save mutation for the add / edit user modal. */
export function useUserForm() {
    const client = useQueryClient();
    const [editing, setEditing] = useState<IUser | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState<UserForm>(emptyForm);
    const [initialForm, setInitialForm] = useState<UserForm>(emptyForm);
    const formDirty = !editing || JSON.stringify(form) !== JSON.stringify(initialForm);

    const save = useMutation({
        mutationFn: async () => {
            const payload: any = { ...form, role_id: Number(form.role_id) };
            if (editing && !payload.password) { delete payload.password; delete payload.password_confirmation; }
            return editing ? userApi.update(editing.id, payload) : userApi.create(payload);
        },
        onSuccess: () => { toast.success(editing ? "User updated" : "User created"); client.invalidateQueries({ queryKey: ["users"] }); closeModal(); },
        onError: (error: any) => toast.error(error?.message || "Could not save user"),
    });

    const closeModal = () => { setModalOpen(false); setEditing(null); setForm(emptyForm); };
    const openCreate = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };
    const openEdit = (user: IUser) => { const next = formFromUser(user); setEditing(user); setForm(next); setInitialForm(next); setModalOpen(true); };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (form.password !== form.password_confirmation) return toast.error("Passwords do not match");
        save.mutate();
    };
    const update = (field: keyof UserForm, value: string) => setForm(current => ({ ...current, [field]: value }));
    const updateFields = (values: Partial<UserForm>) => setForm(current => ({ ...current, ...values }));
    const uploadImage = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        try {
            update("profile_image", await uploadPhotoFile(file));
        } catch (error: any) {
            toast.error(error?.message || "Could not upload image");
        }
    };

    return { editing, modalOpen, form, formDirty, save, closeModal, openCreate, openEdit, submit, update, updateFields, uploadImage };
}

export type UserFormState = ReturnType<typeof useUserForm>;
