import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { roleApi } from "../../services/role";
import { IPermission } from "../../types";
import { ACTIONS, Action, Module, RoleRow, pretty } from "./roleUtils";

/** Roles + available permissions, plus the derived groups / matrix modules / table rows. */
export function useRolesData() {
    const roles = useQuery({ queryKey: ["roles"], queryFn: () => roleApi.getAll({ per_page: 100, sort_by: "name", sort_direction: "asc" }) });
    const permissions = useQuery({ queryKey: ["permissions"], queryFn: () => roleApi.getAvailablePermissions() });

    // permissions grouped by module ("view students" → module "students")
    const groups = useMemo(() => {
        const result: Record<string, IPermission[]> = {};
        (permissions.data || []).forEach(permission => {
            const group = permission.name.split(" ").slice(1).join(" ") || "general";
            (result[group] ||= []).push(permission);
        });
        return result;
    }, [permissions.data]);

    const modules = useMemo<Module[]>(() => Object.entries(groups).map(([module, items]) => {
        const cells: Module["cells"] = {};
        items.forEach(permission => {
            const verb = permission.name.split(" ")[0] as Action;
            if (ACTIONS.includes(verb)) cells[verb] = permission.name;
        });
        return { name: module, cells };
    }).filter(module => Object.keys(module.cells).length), [groups]);

    const matrixNames = useMemo(() => modules.flatMap(module => Object.values(module.cells) as string[]), [modules]);

    const rows = useMemo<RoleRow[]>(() => (roles.data?.data || []).map(role => ({
        id: String(role.id),
        role,
        name: pretty(role.name),
        created: role.created_at || "",
        user: (role as { created_by_name?: string }).created_by_name || "System",
    })), [roles.data]);

    return { roles, permissions, groups, modules, matrixNames, rows };
}
