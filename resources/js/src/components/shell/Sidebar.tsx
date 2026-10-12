import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { usePermission } from "../../hooks/usePermission";
import { sidebarMenu, teacherSidebarMenu, filterMenuByPermissions, cleanEmptySections } from "../../lib/sidebar";
import { TAB_VIEW_PERMISSIONS } from "../../lib/entityConfigs/groups";
import { useOptionalOrganization } from "../../contexts/OrganizationContext";
import Icon from "../Icon";

/** Section headings (menu items show their own title, which is the page title). */
const labels: Record<string, string> = {
    main: "Main", dashboard: "Dashboard", school: "School", teaching: "Teaching", finance: "Finance", reports: "Reports",
    system_configuration: "System Configuration", system_monitoring: "System Monitoring",
    teacher_portal: "Teacher Portal",
};

type Props = { mobileOpen: boolean; closeMobile: () => void };

export default function Sidebar({ mobileOpen, closeMobile }: Props) {
    const location = useLocation();
    const [openMenus, setOpenMenus] = useState<string[]>(() => sidebarMenu
        .filter(item => item.children?.some(child => location.pathname === child.path))
        .map(item => item.title));
    const { hasPermission, hasAnyPermission } = usePermission();
    const organization = useOptionalOrganization()?.organization;
    const hasTeacherPortal = hasPermission("view teacher portal");
    // Teacher shortcuts stay convenient, but the rest of the system is never hidden by the role name:
    // granting a teacher another module's permission immediately adds that module here.
    const portalAdminAccess: Record<string, string[]> = {
        "Academics": ["view stages", "create stages", "edit stages", "delete stages", "view levels", "view rooms", "view shifts", "view periods", "create academic years", "edit academic years", "delete academic years", "create terms", "edit terms", "delete terms", "create classes", "edit classes", "delete classes", "create subjects", "edit subjects", "delete subjects"],
        "Students": ["view responsibles", "view addresses", "create students", "edit students", "delete students"],
        "Teachers & Staff": ["create staff", "edit staff", "delete staff"],
        "Enrollments": ["view transfers", "view class form masters", "view class leaders", "create student enrollments", "edit student enrollments", "delete student enrollments"],
        "Timetable": ["create timetable", "edit timetable", "delete timetable"],
        "Attendance": ["view staff attendance", "delete student attendance", "edit staff attendance", "delete staff attendance"],
        "Examinations": ["view exam schedules", "view exam seating", "view exam attendance", "view report cards", "view certificates", "create exams", "edit exams", "delete exams", "delete results"],
    };
    const standardMenu = hasTeacherPortal
        ? sidebarMenu.filter(item => {
            if (item.title === "main" || item.title === "dashboard") return false;
            const expansion = portalAdminAccess[item.title];
            return !expansion || hasAnyPermission(expansion);
        })
        : sidebarMenu;
    const availableMenu = hasTeacherPortal ? [...teacherSidebarMenu, ...standardMenu] : standardMenu;
    const menu = cleanEmptySections(filterMenuByPermissions(availableMenu, hasAnyPermission)).map(item => {
        if (!item.paths?.length) return item;
        const firstAllowed = item.paths.find(path => !TAB_VIEW_PERMISSIONS[path] || hasPermission(TAB_VIEW_PERMISSIONS[path]));
        return firstAllowed ? { ...item, path: firstAllowed } : item;
    });
    const toggleMenu = (title: string) => setOpenMenus(current => current.includes(title) ? current.filter(item => item !== title) : [...current, title]);

    return <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
        <div className="brand">
            <img className="brand-logo organization-logo logo-light" src={organization?.logo_url || "/assets/img/logo.svg"} alt={organization?.name || "School"}/>
            {organization?.logo_dark_url && <img className="brand-logo organization-logo logo-dark" src={organization.logo_dark_url} alt={organization.name || "School"}/>} 
            <img className="brand-logo-small organization-logo" src={organization?.icon_url || organization?.logo_url || "/assets/img/logo-small.svg"} alt={organization?.name || "School"}/>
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
