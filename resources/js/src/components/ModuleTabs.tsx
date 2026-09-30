import { NavLink } from "react-router-dom";
import { GROUPS } from "../lib/entities";

/** Sub-module tabs (e.g. Students · Parents · Addresses …) shared by record and custom pages. */
export default function ModuleTabs({ group }: { group: string }) {
    const tabs = GROUPS[group];
    if (!tabs || tabs.length < 2) return null;
    return <nav className="module-tabs no-print">{tabs.map(tab => <NavLink key={tab.path} to={tab.path} end className={({ isActive }) => isActive ? "active" : ""}>{tab.label}</NavLink>)}</nav>;
}
