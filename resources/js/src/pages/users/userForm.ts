import { IUser } from "../../types";

export type UserForm = { name: string; email: string; username: string; phone: string; profile_image: string; role_id: string; linked_staff_id: string; status: string; password: string; password_confirmation: string };
export const emptyForm: UserForm = { name: "", email: "", username: "", phone: "", profile_image: "", role_id: "", linked_staff_id: "", status: "active", password: "", password_confirmation: "" };

/** Form values for editing an existing user (password left blank). */
export const formFromUser = (user: IUser): UserForm => ({
    name: user.name,
    email: user.email,
    username: user.username || "",
    phone: user.phone || "",
    profile_image: user.profile_image || "",
    role_id: String(user.roles?.[0]?.id || ""),
    linked_staff_id: String(user.staff?.id || ""),
    status: user.status || "active",
    password: "",
    password_confirmation: "",
});

/** Display code such as USR-00012. */
export const userCode = (user: IUser) => `USR-${String(user.id).padStart(5, "0")}`;
