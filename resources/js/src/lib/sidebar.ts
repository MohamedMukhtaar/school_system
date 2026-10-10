import { MenuItem } from "../types/sidebar";
import { GROUPS } from "./entityConfigs/groups";

/** One sidebar link per module: it opens the module's first page; the other pages are tabs on the page
    (lib/entityConfigs/groups.ts). The link stays highlighted on every page of the module. */
const module = (title: string, icon: string, group: string): MenuItem => ({
    title, icon, path: GROUPS[group][0].path, paths: GROUPS[group].map(tab => tab.path),
});

/*
 * Sidebar, in the order the school is set up and used:
 * classes and people first, then daily teaching work, then money, reports and system tools.
 * Each module is one link; its pages (one per table) are the tabs at the top of the page.
 */
export const sidebarMenu: MenuItem[] = [
    { title: "main", isSection: true },
    { title: "dashboard", icon: "dashboard", path: "/dashboard", permissions: ["view dashboard"] },

    /* ------------------------------------------------------------ School */
    { title: "school", isSection: true },
    module("Academics", "school", "academics"),
    module("Students", "users", "students"),
    module("Teachers & Staff", "roles", "staff"),
    module("Enrollments", "book", "enrollments"),

    /* ------------------------------------------------------------ Teaching */
    { title: "teaching", isSection: true },
    module("Timetable", "clock", "timetable"),
    module("Attendance", "check", "attendance"),
    module("Examinations", "award", "exams"),
    module("Notices", "logs", "notices"),

    /* ------------------------------------------------------------ Finance */
    { title: "finance", isSection: true },
    module("Student Fees", "money", "finance"),
    module("Expenses", "wallet", "expenses"),
    { title: "Payroll", icon: "money", path: "/payroll" },

    /* ------------------------------------------------------------ Reports */
    { title: "reports", isSection: true },
    { title: "Reports", icon: "chart", path: "/reports" },

    /* ------------------------------------------------------------ System Configuration */
    { title: "system_configuration", isSection: true, permissions: ["view users", "manage settings", "view organizations", "view pricing"] },
    { title: "Users", icon: "users", path: "/users", permissions: ["view users"] },
    { title: "Settings", icon: "settings", path: "/settings", permissions: ["manage settings"] },
    { title: "Pricing Engine", icon: "money", path: "/pricing-engine", permissions: ["view pricing"] },

    /* ------------------------------------------------------------ System Monitoring */
    { title: "system_monitoring", isSection: true, permissions: ["view logs", "view trash items"] },
    { title: "Activity Logs", icon: "logs", path: "/logs", permissions: ["view logs"] },
    { title: "Trash", icon: "trash", path: "/trash", permissions: ["view trash items"] },
];

/** Every path reachable from the sidebar (links and submenu entries). */
export const sidebarPaths = (): Set<string> => new Set(sidebarMenu.flatMap(item => [item.path, ...(item.children || []).map(child => child.path)]).filter((path): path is string => !!path));

export const filterMenuByPermissions = (
    menuItems: MenuItem[],
    hasAnyPermission: (permissions: string[]) => boolean
): MenuItem[] => {
    return menuItems
        .map((item) => {
            if (!item.permissions || item.permissions.length === 0) {
                return item;
            }

            if (!hasAnyPermission(item.permissions)) {
                return null;
            }

            if (item.children) {
                const filteredChildren = filterMenuByPermissions(
                    item.children,
                    hasAnyPermission
                );
                return {
                    ...item,
                    children: filteredChildren,
                };
            }

            return item;
        })
        .filter((item): item is MenuItem => item !== null);
};

export const cleanEmptySections = (menuItems: MenuItem[]): MenuItem[] => {
    const cleaned = menuItems.filter((item, index) => {
        if (item.isSection) {
            const nextNonSectionIndex = menuItems.findIndex(
                (nextItem, nextIndex) =>
                    nextIndex > index && !nextItem.isSection
            );

            if (nextNonSectionIndex === -1) {
                return false;
            }

            const nextSectionIndex = menuItems.findIndex(
                (nextItem, nextIndex) => nextIndex > index && nextItem.isSection
            );

            if (
                nextSectionIndex !== -1 &&
                nextSectionIndex < nextNonSectionIndex
            ) {
                return false;
            }
        }

        return true;
    });

    return cleaned;
};

export const getFilteredMenuForUser = (
    userPermissions: string[]
): MenuItem[] => {
    const hasAnyPermission = (requiredPermissions: string[]): boolean => {
        return requiredPermissions.some((permission) =>
            userPermissions.includes(permission)
        );
    };

    return cleanEmptySections(
        filterMenuByPermissions(sidebarMenu, hasAnyPermission)
    );
};
