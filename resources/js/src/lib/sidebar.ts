import { MenuItem } from "../types/sidebar";
import { GROUPS } from "./entityConfigs/groups";

/** One sidebar link per module: it opens the module's first page; the other pages are tabs on the page
    (lib/entityConfigs/groups.ts). The link stays highlighted on every page of the module. */
const module = (title: string, icon: string, group: string, permissions: string[]): MenuItem => ({
    title, icon, path: GROUPS[group][0].path, paths: GROUPS[group].map(tab => tab.path), permissions,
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
    module("Academics", "school", "academics", ["view academic years", "view terms", "view stages", "view levels", "view classes", "view subjects", "view rooms", "view shifts", "view periods"]),
    module("Students", "users", "students", ["view students", "view responsibles", "view addresses"]),
    module("Teachers & Staff", "roles", "staff", ["view staff"]),
    module("Enrollments", "book", "enrollments", ["view student enrollments", "view transfers", "view teacher classes", "view class form masters", "view class leaders"]),

    /* ------------------------------------------------------------ Teaching */
    { title: "teaching", isSection: true },
    module("Timetable", "clock", "timetable", ["view timetable"]),
    module("Attendance", "check", "attendance", ["view student attendance", "view staff attendance", "view staff leaves"]),
    module("Examinations", "award", "exams", ["view exams", "view exam schedules", "view exam seating", "view exam attendance", "view results", "view report cards", "view certificates"]),
    module("Notices", "logs", "notices", ["view notices"]),

    /* ------------------------------------------------------------ Finance */
    { title: "finance", isSection: true },
    module("Student Fees", "money", "finance", ["view charges", "view receipts"]),
    module("Expenses", "wallet", "expenses", ["view expenses", "view expense categories", "view expense payments"]),
    { title: "Payroll", icon: "money", path: "/payroll", permissions: ["view payroll"] },

    /* ------------------------------------------------------------ Reports */
    { title: "reports", isSection: true },
    { title: "Reports", icon: "chart", path: "/reports", permissions: ["view reports"] },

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

/** Focused navigation for users whose role is Teacher; every link uses an existing workflow. */
export const teacherSidebarMenu: MenuItem[] = [
    { title: "teacher_portal", isSection: true, permissions: ["view teacher portal"] },
    { title: "Teacher Dashboard", icon: "dashboard", path: "/dashboard", permissions: ["view dashboard"] },
    { title: "My Classes", icon: "school", path: "/teacher/classes", permissions: ["view teacher classes"] },
    { title: "My Timetable", icon: "clock", path: "/academics/teacher-timetable", permissions: ["view timetable"] },
    { title: "Take Attendance", icon: "check", path: "/attendance/students", permissions: ["view student attendance"] },
    { title: "Examinations", isSection: true, permissions: ["view results"] },
    { title: "Marks Entry", icon: "edit", path: "/exams/results", permissions: ["view results"] },
    { title: "Leave Requests", icon: "calendar", path: "/attendance/leaves", permissions: ["view staff leaves"] },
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
