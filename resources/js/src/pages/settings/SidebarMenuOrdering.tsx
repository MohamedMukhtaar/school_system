import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import { GROUPS, SYSTEM_MENU_GROUPS } from "../../lib/entityConfigs/groups";
import { SETTINGS_NAVIGATION } from "../../lib/entityConfigs/settingsNavigation";
import { orderSidebarSections, sidebarSections, SidebarOrder } from "../../lib/sidebar";
import type { IRootState } from "../../store";
import { updateUser } from "../../store/authSlice";
import axiosInstance from "../../utils/axios";

const move = (items: string[], from: number, to: number) => {
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
};

const menusForSection = (sectionId: string) => {
    const section = sidebarSections.find(item => item.id === sectionId);
    if (!section) return [];
    if (sectionId === "system") return section.items.map(item => ({ id: item.id, label: item.label, icon: item.icon }));
    return section.items.map(item => ({ id: item.id, label: item.label, icon: item.icon }));
};

const tabsForMenu = (menuId: string) => {
    if (menuId === "settings") return SETTINGS_NAVIGATION.map(item => ({ ...item }));
    if (SYSTEM_MENU_GROUPS[menuId]) return SYSTEM_MENU_GROUPS[menuId].map(tab => ({ id: tab.path, label: tab.label, icon: tab.icon }));
    const key = menuId === "teachers-staff" ? "staff" : menuId;
    const configured = GROUPS[key];
    return configured?.map(tab => ({ id: tab.path, label: tab.label, icon: tab.icon })) || [];
};

export default function SidebarMenuOrdering() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const dispatch = useDispatch();
    const defaults = useMemo<SidebarOrder>(() => ({
        sections: sidebarSections.map(section => section.id),
        menus: Object.fromEntries(sidebarSections.map(section => [section.id, menusForSection(section.id).map(menu => menu.id)])),
        tabs: { ...Object.fromEntries(sidebarSections.flatMap(section => menusForSection(section.id).map(menu => [menu.id, tabsForMenu(menu.id).map(tab => tab.id)]))), settings: tabsForMenu("settings").map(tab => tab.id) },
    }), []);
    const saved = user?.preferences?.sidebarOrder || {};
    const [draft, setDraft] = useState<SidebarOrder>({ ...defaults, ...saved, menus: { ...defaults.menus, ...saved.menus }, tabs: { ...defaults.tabs, ...saved.tabs } });
    const [baseline, setBaseline] = useState<SidebarOrder>({ ...defaults, ...saved, menus: { ...defaults.menus, ...saved.menus }, tabs: { ...defaults.tabs, ...saved.tabs } });
    const [sectionId, setSectionId] = useState("academics");
    const [menuId, setMenuId] = useState("academics");
    const [settingsDrilldown, setSettingsDrilldown] = useState(false);
    const [busy, setBusy] = useState(false);
    const sections = useMemo(() => orderSidebarSections(sidebarSections, draft), [draft]);
    const section = sections.find(item => item.id === sectionId) || sections[0];
    const sectionOrder = sections.map(item => item.id);
    const menuOrder = section ? (draft.menus?.[section.id] || menusForSection(section.id).map(menu => menu.id)) : [];
    const selectedMenu = menuOrder.includes(menuId) ? menuId : menuOrder[0] || "";
    const selectedMenuLabel = settingsDrilldown ? "Settings" : menusForSection(section?.id || "").find(menu => menu.id === selectedMenu)?.label || "";
    const tabMenuId = settingsDrilldown ? "settings" : selectedMenu;
    const baseTabs = tabsForMenu(tabMenuId);
    const tabOrder = draft.tabs?.[tabMenuId] || baseTabs.map(tab => tab.id);

    const reorder = (column: "sections" | "menus" | "tabs", from: number, to: number) => {
        if (column === "sections") setDraft(current => ({ ...current, sections: move(sectionOrder, from, to) }));
        else if (column === "menus" && section) {
            const reordered = move(menuOrder, from, to);
            setMenuId(reordered[to] || menuId);
            setDraft(current => ({ ...current, menus: { ...current.menus, [section.id]: reordered } }));
        }
        else if (column === "tabs") setDraft(current => ({ ...current, tabs: { ...current.tabs, [tabMenuId]: move(tabOrder, from, to) } }));
    };

    const persist = async (sidebarOrder: SidebarOrder, reset: boolean) => {
        if (!user) return;
        setBusy(true);
        try {
            await axiosInstance.put("/auth/preferences", { sidebarOrder });
            dispatch(updateUser({ ...user, preferences: { ...user.preferences, sidebarOrder } }));
            setDraft(sidebarOrder);
            setBaseline(sidebarOrder);
            toast.success(reset ? "Sidebar order reset to defaults" : "Sidebar order saved");
        } catch {
            toast.error("Could not save sidebar order");
        } finally { setBusy(false); }
    };

    const renderRows = (ids: string[], selected: string, column: "sections" | "menus" | "tabs") => ids.map((id, index) => {
        const item = column === "sections" ? sections.find(entry => entry.id === id) : column === "menus" ? menusForSection(section?.id || "").find(entry => entry.id === id) : baseTabs.find(entry => entry.id === id);
        const label = item?.label || id;
        return <div className={`smo-row ${id === selected ? "selected" : ""}`} key={id}>
            <button className="smo-handle" title="Drag to reorder" draggable onDragStart={event => event.dataTransfer.setData("text/plain", String(index))} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const from = Number(event.dataTransfer.getData("text/plain")); if (from !== index) reorder(column, from, index); }}><span>⠿</span></button>
            <button className="smo-select" onClick={() => {
                if (column === "sections") { setSectionId(id); setSettingsDrilldown(false); }
                else if (column === "menus") { setMenuId(id); setSettingsDrilldown(false); }
                else if (section?.id === "system" && selectedMenu === "administration" && id === "/settings") setSettingsDrilldown(true);
            }}>{item?.icon && <Icon name={item.icon} size={16}/>}<span>{label}</span></button>
            {(column !== "tabs" || (section?.id === "system" && selectedMenu === "administration" && id === "/settings")) && <button className="smo-next" onClick={() => {
                if (column === "sections") { setSectionId(id); setSettingsDrilldown(false); }
                else if (column === "menus") { setMenuId(id); setSettingsDrilldown(false); }
                else setSettingsDrilldown(true);
            }} aria-label={`Select ${label}`}><Icon name="chevron" size={16}/></button>}
        </div>;
    });

    return <div className="sidebar-ordering">
        <header className="smo-head"><div><h2>Sidebar Menu Ordering</h2><p>Choose a section, then a menu, to reorder the tabs shown for that menu. Save to apply the order to your account.</p></div><div className="smo-actions"><button className="btn btn-light" disabled={busy} onClick={() => { setDraft(defaults); void persist(defaults, true); }}>Reset defaults</button><button className="btn btn-primary" disabled={busy || JSON.stringify(draft) === JSON.stringify(baseline)} onClick={() => void persist(draft, false)}><Icon name="download" size={15}/>{busy ? "Saving…" : "Save order"}</button></div></header>
        <div className="smo-columns">
            <section className="smo-panel"><header><b>Sections</b><small>Groups in your main sidebar</small></header><div>{renderRows(sectionOrder, section?.id || "", "sections")}</div></section>
            <section className="smo-panel"><header><b>Menus <i>· {section?.label || ""}</i></b><small>Menus in the selected section</small></header><div>{renderRows(menuOrder, selectedMenu, "menus")}</div></section>
            <section className="smo-panel"><header><b>Tabs <i>· {selectedMenuLabel}</i></b><small>Links in the selected menu</small></header><div>{renderRows(tabOrder, "", "tabs")}</div></section>
        </div>
    </div>;
}
