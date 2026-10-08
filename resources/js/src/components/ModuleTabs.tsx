import { NavLink } from "react-router-dom";
import { GROUPS } from "../lib/entities";

/** Sub-module tabs (e.g. Students · Parents · Addresses …) for menus that have no sidebar submenu. */
export default function ModuleTabs({ group }: { group: string }) {
    const tabs = GROUPS[group];
    if (!tabs || tabs.length < 2) return null;
    // menus with a sidebar submenu already list these pages, so tabs would duplicate them
    // hide the tabs when the sidebar already links to every one of these pages
    return <nav className="module-tabs no-print">{tabs.map(tab => <NavLink key={tab.path} to={tab.path} end className={({ isActive }) => isActive ? "active" : ""}>{tab.label}</NavLink>)}</nav>;
}
