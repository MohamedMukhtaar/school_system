import { Navigate, useParams } from "react-router-dom";
import ModuleTabs from "../components/ModuleTabs";

/** Landing page for a System menu; its links are shown as the menu's tab bar. */
export default function SystemMenuPage() {
    const { menu } = useParams<{ menu: string }>();
    const group = menu === "operations" ? "operations" : "administration";
    const firstTab = group === "operations" ? "/logs" : "/users";
    if (window.location.pathname === `/system/${group}`) return <Navigate to={firstTab} replace/>;
    return <div className="system-menu-page"><ModuleTabs group={group}/></div>;
}
