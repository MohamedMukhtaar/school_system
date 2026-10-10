import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { userApi } from "../../services/user";
import { IUser } from "../../types";

/** State for the reset-password modal. */
export function useResetPassword() {
    const [resettingUser, setResettingUser] = useState<IUser | null>(null);
    const [resetForm, setResetForm] = useState({ password: "", confirmation: "" });
    const [showResetPassword, setShowResetPassword] = useState(false);

    const resetPassword = (user: IUser) => { setResettingUser(user); setResetForm({ password: "", confirmation: "" }); setShowResetPassword(false); };
    const confirmPasswordReset = async (event: FormEvent) => {
        event.preventDefault();
        if (resetForm.password.length < 8) return toast.error("Password must contain at least 8 characters");
        if (resetForm.password !== resetForm.confirmation) return toast.error("Passwords do not match");
        if (!resettingUser) return;
        try {
            await userApi.update(resettingUser.id, { password: resetForm.password, password_confirmation: resetForm.confirmation } as any);
            toast.success(`Password reset for ${resettingUser.name}`);
            setResettingUser(null);
        } catch (error: any) { toast.error(error?.message || "Could not reset password"); }
    };

    return { resettingUser, setResettingUser, resetForm, setResetForm, showResetPassword, setShowResetPassword, resetPassword, confirmPasswordReset };
}

export type ResetPasswordState = ReturnType<typeof useResetPassword>;
