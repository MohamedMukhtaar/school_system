import { NavLink } from "react-router-dom";
import { GROUPS } from "../lib/entities";

/** Tabs of a module (e.g. Students · Parents · Addresses): one tab per page / table; the sidebar has one link per module. */
export default function ModuleTabs({ group }: { group: string }) {
    const tabs = GROUPS[group];
    if (!tabs || tabs.length < 2) return null;
    return <nav className="module-tabs no-print">{tabs.map(tab => <NavLink key={tab.path} to={tab.path} end className={({ isActive }) => isActive ? "active" : ""}>{tab.label}</NavLink>)}</nav>;
}
