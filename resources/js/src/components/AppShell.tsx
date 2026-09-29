import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { IRootState } from "../store";
import { useLogout } from "../hooks/useAuth";
import { usePermission } from "../hooks/usePermission";
import { sidebarMenu, filterMenuByPermissions } from "../lib/sidebar";
import Icon from "./Icon";

interface AppShellProps {
    children: React.ReactNode;
}

const AppShell: React.FC<AppShellProps> = ({ children }) => {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [languageOpen, setLanguageOpen] = useState(false);
    const [language, setLanguage] = useState({ code: "en", flag: "us", label: "English" });
    const [theme, setTheme] = useState(() => localStorage.getItem("school-theme") || "light");
    const location = useLocation();
    const [openMenus, setOpenMenus] = useState<string[]>(() => sidebarMenu.filter(item => item.children?.some(child => location.pathname === child.path)).map(item => item.title));
    const navigate = useNavigate();
    const user = useSelector((state: IRootState) => state.auth.user);
    const { hasAnyPermission } = usePermission();
    const logout = useLogout();
    const menu = filterMenuByPermissions(sidebarMenu, hasAnyPermission);
    const toggleMenu = (title: string) => setOpenMenus(current => current.includes(title) ? current.filter(item => item !== title) : [...current, title]);

    useEffect(() => {
        const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        document.documentElement.dataset.theme = theme === "system" ? (systemDark ? "dark" : "light") : theme;
        localStorage.setItem("school-theme", theme);
    }, [theme]);

    const toggleFullscreen = async () => {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    };
    const cycleTheme = () => setTheme(current => current === "system" ? "light" : current === "light" ? "dark" : "system");

    const handleLogout = async () => {
        await logout.mutateAsync();
        navigate("/auth/login");
    };

    const labels: Record<string, string> = {
        dashboard: "Dashboard", school_management: "School Management",
        students: "Students", teachers_staff: "Teachers & Staff", academics: "Academics", timetable: "Time Table",
        attendance: "Attendance", examinations: "Examinations", expenses: "Expenses", finance: "Finance", reports: "Reports",
        school_services: "School Services", library: "Library", transport: "Transport",
        communication: "Communication", configuration: "User Management", settings: "Settings",
        system_monitoring: "System Monitoring", logs: "Activity Logs", trash_items: "Trash", users: "Users"
    };

    return <div className={`admin-layout ${collapsed ? "sidebar-collapsed" : ""}`}>
        {mobileOpen && <button className="sidebar-backdrop" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
        <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
            <div className="brand"><img className="brand-logo" src="/assets/img/logo.svg" alt="DreamPOS"/><img className="brand-logo-small" src="/assets/img/logo-small.svg" alt="DreamPOS"/></div>
            <nav className="sidebar-nav">{menu.map((item, index) => item.isSection ?
                <div className="menu-section" key={`${item.title}-${index}`}>{labels[item.title] || item.title}</div> : item.children ?
                <div className={`menu-group ${openMenus.includes(item.title) ? "is-open" : ""}`} key={item.title}><button type="button" className="menu-parent" onClick={() => toggleMenu(item.title)}><Icon name={(item.icon || "users") as any}/><span>{labels[item.title] || item.title}</span><Icon name="chevron" size={15}/></button><div className="submenu">{item.children.map(child => <NavLink key={child.path} to={child.path!} onClick={() => setMobileOpen(false)} className={({isActive}) => isActive ? "active" : ""}><span className="menu-dot"/>{child.title}</NavLink>)}</div></div> :
                <NavLink key={item.path} to={item.path!} onClick={() => setMobileOpen(false)} className={({isActive}) => isActive ? "menu-link active" : "menu-link"}><Icon name={(item.icon || "dashboard") as any}/><span>{labels[item.title] || item.title}</span></NavLink>
            )}</nav>
        </aside>
        <div className="main-panel">
            <header className="topbar"><button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Icon name="menu"/></button><button className="collapse-button header-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}><Icon name="menu" size={19}/></button><div className="top-search"><Icon name="search" size={17}/><input placeholder="Search"/><kbd>⌘ K</kbd></div><div className="top-actions"><button className="icon-button fullscreen-button" onClick={toggleFullscreen} aria-label="Toggle fullscreen"><span className="fullscreen-glyph"/></button><button className={`icon-button direct-theme ${theme}`} onClick={cycleTheme} aria-label={`Current mode: ${theme}. Click to change mode`} title={`Appearance: ${theme}`}>{theme==="dark"?<span className="moon-icon">☾</span>:theme==="system"?<span className="monitor-icon"/>:<span className="sun-icon">☀</span>}</button><div className="header-dropdown"><button className="nav-language-trigger" onClick={()=>setLanguageOpen(!languageOpen)} aria-label={`Language: ${language.label}`}><span className={`flag-icon flag-${language.flag}`}/></button>{languageOpen&&<div className="control-menu navbar-language-menu">{[{code:"en",flag:"us",label:"English"},{code:"ar",flag:"ae",label:"Arabic"},{code:"so",flag:"so",label:"Somali"}].map(item=><button key={item.code} className={language.code===item.code?"active":""} onClick={()=>{setLanguage(item);setLanguageOpen(false)}}><span className={`flag-icon flag-${item.flag}`}>{item.flag==="so"?"★":""}</span>{item.label}</button>)}</div>}</div><button className="icon-button" aria-label="Notifications"><Icon name="bell" size={17}/></button><div className="profile-wrap"><button className="profile-button header-profile" onClick={() => setProfileOpen(!profileOpen)}><img src="/assets/img/profiles/avatar-01.jpg" alt={user?.name || "Admin"}/><span className="profile-copy"><b>{user?.name || "Admin"}</b><small>{user?.roles?.[0]?.name || "admin"}</small></span></button>{profileOpen && <div className="profile-menu dreampos-profile"><div className="profile-summary"><img src="/assets/img/profiles/avatar-01.jpg" alt=""/><div><b>{user?.name || "Admin User"}</b><small>{user?.roles?.[0]?.name || "Administrator"}</small></div></div><button>◎ &nbsp; My Profile</button><button onClick={()=>navigate("/reports/students")}>▧ &nbsp; Reports</button><button><Icon name="settings" size={15}/> Settings</button><hr/><button className="logout-button" onClick={handleLogout} disabled={logout.isPending}>↪ &nbsp; {logout.isPending ? "Signing out..." : "Logout"}</button></div>}</div></div></header>
            <main className="content-area">{children}</main>
        </div>
    </div>;
};

export default AppShell;
