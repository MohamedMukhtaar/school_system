import { ITimestamped } from "./common";
import { IPermission, IRole } from "./role";

// User interface
export interface IUser extends ITimestamped {
    id: number;
    name: string;
    username?: string | null;
    email: string;
    user_type?: string;
    email_verified_at: string | null;
    phone?: string | null;
    address?: string | null;
    profile_image?: string | null;
    fcm_token?: string | null;
    provider?: string | null;
    status?: string;
    preferences?: { theme?: "light" | "dark" | "system"; language?: "en" | "ar" | "so"; sidebarOrder?: { sections?: string[]; menus?: Record<string, string[]>; tabs?: Record<string, string[]> } };
    roles?: IRole[] | null;
    permissions?: IPermission[];
    staff?: { id: number; staff_no?: string; first_name?: string; last_name?: string; email?: string; staff_type?: string } | null;
    student?: { id: number; admission_no?: string; first_name?: string; last_name?: string } | null;
    responsible?: { id: number; name?: string; phone1?: string } | null;
}
