import { NavLink, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { GROUPS } from "../lib/entities";
import { TAB_VIEW_PERMISSIONS } from "../lib/entityConfigs/groups";
import { usePermission } from "../hooks/usePermission";
import { useT } from "../lib/i18n";
import type { IRootState } from "../store";
import Icon from "./Icon";

/** Tabs of a module (e.g. Students · Parents · Addresses): one tab per page / table; the sidebar has one link per module. */
export default function ModuleTabs({ group }: { group: string }) {
    const { hasPermission } = usePermission();
    const { pathname } = useLocation();
    const user = useSelector((state: IRootState) => state.auth.user);
    const isTeacher = !!user?.roles?.some(role => role.name.toLowerCase() === "teacher");
    const allowedTabs = GROUPS[group]?.filter(tab => {
        const permission = TAB_VIEW_PERMISSIONS[tab.path];
        return !permission || hasPermission(permission);
    });
    // A teacher portal page is a focused workflow. Do not expose administrative
    // sibling tabs (for example Teachers and Staff next to My Leave Requests).
    const tabs = isTeacher ? allowedTabs?.filter(tab => tab.path === pathname) : allowedTabs;
    const { tr } = useT();
    if (!tabs || tabs.length < 2) return null;
    return <nav className="module-tabs no-print">{tabs.map(tab => <NavLink key={tab.path} to={tab.path} end className={({ isActive }) => isActive ? "active" : ""}><Icon name={tab.icon} size={15}/><span>{tr(tab.label)}</span></NavLink>)}</nav>;
}
