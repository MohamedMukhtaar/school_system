import { MenuItem } from "../types/sidebar";

export const sidebarMenu: MenuItem[] = [
    /* ------------------------------------------------------------ Main */
    { title: "main", isSection: true },
    { title: "dashboard", icon: "dashboard", path: "/dashboard", permissions: ["view dashboard"] },
    { title: "academics", icon: "school", path: "/academics" },
    { title: "class_bases", icon: "book", path: "/class-bases" },
    { title: "timetable", icon: "clock", path: "/academics/class-timetable" },
    { title: "students", icon: "users", path: "/students" },
    { title: "teachers_staff", icon: "roles", path: "/teachers" },
    { title: "examinations", icon: "award", path: "/exams" },

    /* ------------------------------------------------------------ Attendance */
    { title: "attendance", isSection: true },
    { title: "attendance_records", icon: "check", path: "/attendance/students" },

    /* ------------------------------------------------------------ Finance */
    { title: "finance", isSection: true },
    { title: "student_finance", icon: "money", path: "/finance/charges" },
    { title: "pricing_engine", icon: "money", path: "/pricing-engine", permissions: ["view pricing"] },
    { title: "expenses", icon: "wallet", path: "/expenses" },

    /* ------------------------------------------------------------ Reports */
    { title: "reports", isSection: true },
    { title: "reports_page", icon: "chart", path: "/reports" },

    /* ------------------------------------------------------------ System Configuration */
    { title: "system_configuration", isSection: true, permissions: ["view users", "manage settings", "view organizations", "view pricing"] },
    { title: "users", icon: "users", path: "/users", permissions: ["view users"] },
    { title: "settings", icon: "settings", path: "/settings", permissions: ["manage settings"] },

    /* ------------------------------------------------------------ System Monitoring */
    { title: "system_monitoring", isSection: true, permissions: ["view logs", "view trash items"] },
    { title: "logs", icon: "logs", path: "/logs", permissions: ["view logs"] },
    { title: "trash_items", icon: "trash", path: "/trash", permissions: ["view trash items"] },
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
