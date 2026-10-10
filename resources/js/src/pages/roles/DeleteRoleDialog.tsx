import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import DeleteDialog from "../../components/DeleteDialog";
import axiosInstance from "../../utils/axios";
import { IRole } from "../../types";
import { pretty } from "./roleUtils";

/** Confirm-and-delete dialog for a role (asks for a reason). */
export default function DeleteRoleDialog({ role, onClose }: { role: IRole | null; onClose: () => void }) {
    const client = useQueryClient();
    const remove = useMutation({
        mutationFn: ({ id, reason }: { id: number; name: string; reason: string }) => axiosInstance.delete(`/roles/${id}`, { data: { reason } }),
        onSuccess: () => { toast.success("Role deleted"); client.invalidateQueries({ queryKey: ["roles"] }); onClose(); },
        onError: (error: any) => toast.error(error?.message || "Could not delete role"),
    });

    return <DeleteDialog open={!!role} onClose={onClose} title="Delete Role"
        message={`Are you sure you want to delete ${role ? pretty(role.name) : "this role"}?`}
        pending={remove.isPending}
        onDelete={reason => role && remove.mutate({ id: role.id, name: role.name, reason })}/>;
}
