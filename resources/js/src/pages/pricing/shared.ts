import { useSelector } from "react-redux";
import { toast } from "sonner";
import { IRootState } from "../../store";
import { usePermission } from "../../hooks/usePermission";
import { Actor } from "../../lib/pricing";

export type Tab = "fees" | "schemes" | "students" | "tax" | "calculator";

export const TABS: { id: Tab; label: string }[] = [
    { id: "fees", label: "Fee Structure" },
    { id: "schemes", label: "Discounts & Scholarships" },
    { id: "students", label: "Student Discounts" },
    { id: "tax", label: "Tax Rules" },
    { id: "calculator", label: "Fee Calculator" },
];

export const scope = (fees: string[]) => fees.length ? fees.join(", ") : "All fees";

/** Shows the outcome of a save (the database answers asynchronously); resolves to the error, if any. */
export const report = async (result: string | null | Promise<string | null>, success: string) => {
    const error = await result;
    if (error) toast.error(error);
    else toast.success(success);
    return error;
};

/** Admin may do everything; otherwise "manage pricing" gives discounts to students and "edit pricing" changes rules and tax. */
export function useActor(): Actor {
    const user = useSelector((state: IRootState) => state.auth.user);
    const { hasPermission } = usePermission();
    const admin = !!user?.roles?.some(role => role.name.toLowerCase() === "admin");
    return {
        name: user?.name || "Admin",
        canAssign: admin || hasPermission("manage pricing"),
        canConfigure: admin || hasPermission("edit pricing"),
    };
}
