import { useT } from "../../lib/i18n";
import Icon from "../Icon";
import BranchSwitcher from "../BranchSwitcher";
import NotificationBell from "../NotificationBell";
import LanguageMenu from "./LanguageMenu";
import ProfileMenu from "./ProfileMenu";
import type { Language } from "./languages";

type Props = {
    collapsed: boolean;
    toggleCollapsed: () => void;
    openMobile: () => void;
    theme: string;
    cycleTheme: () => void;
    language: Language;
    setLanguage: (item: { code: string }) => void;
};

const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
};

export default function Topbar({ collapsed, toggleCollapsed, openMobile, theme, cycleTheme, language, setLanguage }: Props) {
    const { tr } = useT();
    return <header className="topbar">
        <button className="icon-button mobile-menu" onClick={openMobile} aria-label="Open menu"><Icon name="menu"/></button>
        <button className="collapse-button header-collapse" onClick={toggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            <Icon name="menu" size={19}/>
        </button>
        <div className="top-search"><Icon name="search" size={17}/><input placeholder={tr("Search")}/><kbd>⌘ K</kbd></div>
        <div className="top-actions">
            <BranchSwitcher/>
            <button className="icon-button fullscreen-button" onClick={toggleFullscreen} aria-label="Toggle fullscreen"><span className="fullscreen-glyph"/></button>
            <button className={`icon-button direct-theme ${theme}`} onClick={cycleTheme} aria-label={`Current mode: ${theme}. Click to change mode`} title={`Appearance: ${theme}`}>
                {theme === "dark" ? <span className="moon-icon">☾</span> : theme === "system" ? <span className="monitor-icon"/> : <span className="sun-icon">☀</span>}
            </button>
            <LanguageMenu language={language} setLanguage={setLanguage}/>
            <NotificationBell/>
            <ProfileMenu/>
        </div>
    </header>;
}
