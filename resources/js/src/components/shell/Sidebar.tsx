import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { usePermission } from "../../hooks/usePermission";
import { sidebarMenu, filterMenuByPermissions } from "../../lib/sidebar";
import Icon from "../Icon";

/** Section headings (menu items show their own title, which is the page title). */
const labels: Record<string, string> = {
    main: "Main", dashboard: "Dashboard", school: "School", teaching: "Teaching", finance: "Finance", reports: "Reports",
    system_configuration: "System Configuration", system_monitoring: "System Monitoring",
};

type Props = { mobileOpen: boolean; closeMobile: () => void };

export default function Sidebar({ mobileOpen, closeMobile }: Props) {
    const location = useLocation();
    const [openMenus, setOpenMenus] = useState<string[]>(() => sidebarMenu
        .filter(item => item.children?.some(child => location.pathname === child.path))
        .map(item => item.title));
    const { hasAnyPermission } = usePermission();
    const menu = filterMenuByPermissions(sidebarMenu, hasAnyPermission);
    const toggleMenu = (title: string) => setOpenMenus(current => current.includes(title) ? current.filter(item => item !== title) : [...current, title]);

    return <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
        <div className="brand">
            <img className="brand-logo" src="/assets/img/logo.svg" alt="DreamPOS"/>
            <img className="brand-logo-small" src="/assets/img/logo-small.svg" alt="DreamPOS"/>
        </div>
        <nav className="sidebar-nav">{menu.map((item, index) => {
            if (item.isSection) return <div className="menu-section" key={`${item.title}-${index}`}>{labels[item.title] || item.title}</div>;
            if (item.children) return <div className={`menu-group ${openMenus.includes(item.title) ? "is-open" : ""}`} key={item.title}>
                <button type="button" className="menu-parent" onClick={() => toggleMenu(item.title)}>
                    <Icon name={(item.icon || "users") as any}/>
                    <span>{labels[item.title] || item.title}</span>
                    <Icon name="chevron" size={15}/>
                </button>
                <div className="submenu">{item.children.map(child =>
                    <NavLink key={child.path} to={child.path!} end onClick={closeMobile} className={({isActive}) => isActive ? "active" : ""}><span className="menu-dot"/>{child.title}</NavLink>
                )}</div>
            </div>;
            // a module link is active on any of its pages (tabs); other links when their address matches
            const active = (isActive: boolean) => item.paths ? item.paths.includes(location.pathname) : isActive;
            return <NavLink key={item.path} to={item.path!} onClick={closeMobile} className={({isActive}) => active(isActive) ? "menu-link active" : "menu-link"}>
                <Icon name={(item.icon || "dashboard") as any}/>
                <span>{labels[item.title] || item.title}</span>
            </NavLink>;
        })}</nav>
    </aside>;
}
