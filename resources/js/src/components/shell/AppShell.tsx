import React, { useEffect, useState } from "react";
import { setActor } from "../../lib/data/store";
import DataGate from "../DataGate";
import DatabaseUpdateBanner from "../DatabaseUpdateBanner";
import AppFooter from "./AppFooter";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import { useApplyTheme, usePreferences } from "./usePreferences";
import { useIdleLock } from "../../hooks/useIdleLock";

interface AppShellProps {
    children: React.ReactNode;
}

const AppShell: React.FC<AppShellProps> = ({ children }) => {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const { user, language, theme, setLanguage, cycleTheme } = usePreferences();
    useIdleLock();
    // records saved from here on carry this name in their "Who" column
    useEffect(() => { setActor(user?.name || ""); }, [user?.name]);
    useApplyTheme(theme);

    return <div className={`admin-layout ${collapsed ? "sidebar-collapsed" : ""}`}>
        {mobileOpen && <button className="sidebar-backdrop" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
        <Sidebar mobileOpen={mobileOpen} closeMobile={() => setMobileOpen(false)}/>
        <div className="main-panel">
            <Topbar
                collapsed={collapsed}
                toggleCollapsed={() => setCollapsed(!collapsed)}
                openMobile={() => setMobileOpen(true)}
                theme={theme}
                cycleTheme={cycleTheme}
                language={language}
                setLanguage={setLanguage}
            />
            <main className="content-area"><DatabaseUpdateBanner/><DataGate>{children}</DataGate></main>
            <AppFooter/>
        </div>
    </div>;
};

export default AppShell;
