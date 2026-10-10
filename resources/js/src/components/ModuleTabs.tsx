import { NavLink } from "react-router-dom";
import { GROUPS } from "../lib/entities";
import { TAB_VIEW_PERMISSIONS } from "../lib/entityConfigs/groups";
import { usePermission } from "../hooks/usePermission";

/** Tabs of a module (e.g. Students · Parents · Addresses): one tab per page / table; the sidebar has one link per module. */
export default function ModuleTabs({ group }: { group: string }) {
    const { hasPermission } = usePermission();
    const tabs = GROUPS[group]?.filter(tab => {
        const permission = TAB_VIEW_PERMISSIONS[tab.path];
        return !permission || hasPermission(permission);
    });
    if (!tabs || tabs.length < 2) return null;
    return <nav className="module-tabs no-print">{tabs.map(tab => <NavLink key={tab.path} to={tab.path} end className={({ isActive }) => isActive ? "active" : ""}>{tab.label}</NavLink>)}</nav>;
}
