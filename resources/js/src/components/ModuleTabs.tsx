import { NavLink, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { GROUPS } from "../lib/entities";
import { GROUP_MENU_IDS, SYSTEM_MENU_GROUPS, SYSTEM_TAB_PERMISSIONS, TAB_VIEW_PERMISSIONS } from "../lib/entityConfigs/groups";
import { usePermission } from "../hooks/usePermission";
import { useT } from "../lib/i18n";
import type { IRootState } from "../store";
import Icon from "./Icon";

/** Tabs of a module (e.g. Students · Parents · Addresses): one tab per page / table; the sidebar has one link per module. */
export default function ModuleTabs({ group }: { group: string }) {
    const { hasPermission } = usePermission();
    const { pathname } = useLocation();
    const user = useSelector((state: IRootState) => state.auth.user);
    const menuId = GROUP_MENU_IDS[group];
    const savedOrder = user?.preferences?.sidebarOrder?.tabs?.[menuId] || [];
    const orderRank = new Map(savedOrder.map((path, index) => [path, index]));
    const isTeacher = !!user?.roles?.some(role => role.name.toLowerCase() === "teacher");
    const systemGroup = group === "system-operations" ? "operations" : group === "system-administration" ? "administration" : group;
    const systemTabs = SYSTEM_MENU_GROUPS[systemGroup as keyof typeof SYSTEM_MENU_GROUPS];
    const allowedTabs = (systemTabs || GROUPS[group])?.filter(tab => {
        const permission = SYSTEM_TAB_PERMISSIONS[tab.path] || TAB_VIEW_PERMISSIONS[tab.path];
        return !permission || hasPermission(permission);
    }).sort((a, b) => (orderRank.get(a.path) ?? Number.MAX_SAFE_INTEGER) - (orderRank.get(b.path) ?? Number.MAX_SAFE_INTEGER));
    // A teacher portal page is a focused workflow. Do not expose administrative
    // sibling tabs (for example Teachers and Staff next to My Leave Requests).
    const tabs = isTeacher ? allowedTabs?.filter(tab => tab.path === pathname) : allowedTabs;
    const { tr } = useT();
    if (!tabs || tabs.length < 1) return null;
    return <nav className="module-tabs no-print">{tabs.map(tab => <NavLink key={tab.path} to={tab.path} end className={({ isActive }) => isActive ? "active" : ""}><Icon name={tab.icon} size={15}/><span>{tr(tab.label)}</span></NavLink>)}</nav>;
}
