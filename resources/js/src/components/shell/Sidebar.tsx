import { useMemo } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { usePermission } from "../../hooks/usePermission";
import { useSelector } from "react-redux";
import type { IRootState } from "../../store";
import { useT } from "../../lib/i18n";
import { activeMenuItemId, orderSidebarSections, resolvedItemRoute, sectionContainsItem, visibleSidebarSections } from "../../lib/sidebar";
import type { MenuItem } from "../../types/sidebar";
import Icon from "../Icon";

type Props = { mobileOpen: boolean; closeMobile: () => void };
export default function Sidebar({ mobileOpen, closeMobile }: Props) {
    const location = useLocation();
    const user = useSelector((state: IRootState) => state.auth.user);
    const { hasPermission, hasAnyPermission, hasAnyRole } = usePermission();
    const { tr } = useT();

    const sections = useMemo(() => {
        const visible = visibleSidebarSections({ hasAnyPermission, hasAnyRole });
        const prefs = user?.preferences?.sidebarOrder;
        return orderSidebarSections(visible, prefs);
    }, [hasAnyPermission, hasAnyRole, user?.preferences?.sidebarOrder]);
    const activeItemId = useMemo(() => activeMenuItemId(sections, location.pathname), [sections, location.pathname]);

    const itemContainsActive = (item: MenuItem): boolean =>
        item.id === activeItemId || !!item.children?.some(itemContainsActive);

    const renderItem = (item: MenuItem) => {
        const route = resolvedItemRoute(item, hasPermission);
        const hasChildren = !!item.children?.length;
        const childIsActive = !!item.children?.some(itemContainsActive);

        if (hasChildren) {
            return <div className={`menu-group is-open ${childIsActive ? "has-active-child" : ""}`} key={item.id}>
                <NavLink className="menu-parent" to={item.route || "#"} onClick={closeMobile}>{item.icon && <Icon name={item.icon}/>}<span>{tr(item.label)}</span></NavLink>
                <div className="submenu">{item.children!.map(renderItem)}</div>
            </div>;
        }

        if (!route) return null;
        const active = item.id === activeItemId;
        return <NavLink key={item.id} to={route} end onClick={closeMobile} className={active ? "menu-link active" : "menu-link"}>
            {item.icon && <Icon name={item.icon}/>}<span>{tr(item.label)}</span>
        </NavLink>;
    };

    return <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
        <div className="brand" aria-label={tr("Al Masal School")}>
            <span className="brand-mark"><Icon name="school" size={21}/></span>
            <div className="brand-copy"><b>{tr("Al Masal School")}</b><small>{tr("School Management")}</small></div>
        </div>
        <nav className="sidebar-nav" aria-label="Main navigation">
            {sections.map(section => {
                const sectionIsActive = sectionContainsItem(section, activeItemId);
                return <section className={`sidebar-section ${sectionIsActive ? "has-active-item" : ""}`} key={section.id}>
                    <div className="menu-section">{tr(section.label)}</div>
                    <div className="section-items">{section.items.map(renderItem)}</div>
                </section>;
            })}
        </nav>
    </aside>;
}
