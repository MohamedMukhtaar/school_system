import { GROUPS, GROUP_MENU_IDS, PATHS, TAB_VIEW_PERMISSIONS } from "./entityConfigs/groups";
import type {
    MenuItem,
    MenuSection,
    SidebarAccess,
    SidebarAccessChecker,
} from "../types/sidebar";
import type { IconName } from "../components/Icon";

/** One module link whose active state covers all of its existing tabs. */
const module = (
    id: string,
    label: string,
    icon: IconName,
    group: keyof typeof GROUPS,
    permissions: string[],
    access: SidebarAccess = {},
): MenuItem => {
    const routes = GROUPS[group].map((tab) => tab.path);
    return {
        id,
        label,
        icon,
        route: routes[0],
        matchRoutes: routes,
        permissions,
        ...access,
    };
};

const link = (
    id: string,
    label: string,
    icon: IconName,
    route: string,
    permissions: string[],
    access: SidebarAccess = {},
): MenuItem => ({
    id,
    label,
    icon,
    route,
    matchRoutes: [route],
    permissions,
    ...access,
});

// A dashboard is deliberately role-bound. Permissions control the modules inside
// the app, but must never accidentally give an unrelated account the admin home.
// Finance users share the normal Dashboard URL; its page selects their finance view.
const dashboardUsers: SidebarAccess = {
    roles: ["admin", "accountant", "finance"],
    excludeRoles: ["teacher", "student", "parent"],
};
const operationalAdminOnly: SidebarAccess = { excludeRoles: ["teacher", "student", "accountant", "finance", "parent"] };
const financeStaffOnly: SidebarAccess = { excludeRoles: ["teacher", "student", "parent"] };

/**
 * The complete navigation model. Visibility is decided from this structure only;
 * routes retain their existing authorization guards and URLs.
 */
export const sidebarSections: MenuSection[] = [
    {
        id: "teacher-portal",
        label: "Teacher Portal",
        roles: ["teacher"],
        permissions: ["view teacher portal"],
        items: [
            link(
                "teacher-dashboard",
                "Teacher Dashboard",
                "dashboard",
                "/dashboard",
                ["view dashboard"],
            ),
            link("my-classes", "My Classes", "school", "/teacher/classes", [
                "view teacher classes",
            ]),
            link("lesson-setup", "Lesson Setup", "book", PATHS.teacherLessons, [
                "view teacher portal",
            ]),
            link(
                "my-timetable",
                "My Timetable",
                "clock",
                PATHS.teacherTimetable,
                ["view timetable"],
            ),
            link(
                "take-attendance",
                "Take Attendance",
                "check",
                PATHS.studentAttendance,
                ["view student attendance"],
            ),
            link("marks-entry", "Marks Entry", "edit", PATHS.examResults, [
                "view results",
            ]),
            link("online-exams", "Online Exams", "book", PATHS.onlineExams, [
                "manage online exams",
            ]),
            link(
                "my-leave-requests",
                "My Leave Requests",
                "calendar",
                PATHS.leaveRequests,
                ["view staff leaves"],
            ),
        ],
    },
    {
        id: "student-portal",
        label: "Student Portal",
        roles: ["student"],
        permissions: ["take online exams"],
        items: [
            link("my-online-exams", "My Online Exams", "book", PATHS.myOnlineExams, [
                "take online exams",
            ]),
        ],
    },
    {
        id: "parent-portal",
        label: "Parent Portal",
        roles: ["parent"],
        items: [
            link("parent-dashboard", "Parent Dashboard", "dashboard", "/dashboard", []),
            link("parent-children", "My Children", "student", "/parent/children", []),
            link("parent-attendance", "Attendance", "check", "/parent/attendance", []),
            link("parent-results", "Exam Results", "award", "/parent/results", []),
            link("parent-fees", "Fees & Payments", "receipt", "/parent/fees", []),
            link("parent-reports", "Reports", "chart", "/parent/reports", []),
            link("parent-notices", "Notices", "bell", "/parent/notices", []),
        ],
    },
    {
        id: "dashboard",
        label: "Dashboard",
        ...dashboardUsers,
        items: [
            link("dashboard", "Dashboard", "dashboard", "/dashboard", [
                "view dashboard",
                "view charges",
                "view receipts",
                "view expenses",
                "view payroll",
                "view pricing",
            ]),
        ],
    },
    {
        id: "academics",
        label: "Academics",
        ...operationalAdminOnly,
        items: [
            module("academics", "Academics", "school", "academics", [
                "view academic years",
                "view terms",
                "view stages",
                "view levels",
                "view classes",
                "view subjects",
                "view rooms",
                "view shifts",
                "view periods",
            ]),
            module("timetable", "Timetable", "clock", "timetable", [
                "view timetable",
            ]),
        ],
    },

    {
        id: "student-management",
        label: "Student Management",
        ...operationalAdminOnly,
        items: [
            module("students", "Students", "users", "students", [
                "view students",
                "view responsibles",
                "view addresses",
            ]),
            module("enrollments", "Enrollments", "book", "enrollments", [
                "view student enrollments",
                "view teacher classes",
                "view class form masters",
                "view class leaders",
            ]),
            module("academic-transfers", "Academic Transfers", "refresh", "transfers", [
                "view transfers",
            ]),
        ],
    },
    {
        id: "examinations",
        label: "Examinations",
        ...operationalAdminOnly,
        items: [
            module("examinations", "Examinations", "award", "exams", [
                "view exams",
                "view exam schedules",
                "view exam seating",
                "view exam attendance",
                "view results",
                "view report cards",
                "view certificates",
                "manage online exams",
            ]),
        ],
    },
    {
        id: "employee-management",
        label: "Employee Management",
        ...operationalAdminOnly,
        items: [
            {
                ...module(
                    "teachers-staff",
                    "Teachers & Staff",
                    "roles",
                    "staff",
                    ["view staff"],
                ),
                // Leave requests have their own item below, so it cannot also activate this one.
                matchRoutes: [PATHS.teachers, PATHS.staff],
            },
            link(
                "leave-requests",
                "Leave Requests",
                "calendar",
                PATHS.leaveRequests,
                ["view staff leaves"],
            ),
        ],
    },
    {
        id: "daily",
        label: "Daily",
        ...operationalAdminOnly,
        items: [
            module("attendance", "Attendance", "check", "attendance", [
                "view student attendance",
                "view staff attendance",
            ]),
            module("notices", "Notices", "bell", "notices", ["view notices"]),
        ],
    },
    {
        id: "finance",
        label: "Finance",
        ...financeStaffOnly,
        items: [
            module("charges", "Charges", "receipt", "finance", [
                "view charges",
                "view receipts",
            ]),
            module("expenses", "Expenses", "wallet", "expenses", [
                "view expenses",
                "view expense categories",
                "view expense payments",
            ]),
            module("payroll", "Payroll", "calendar", "payroll", [
                "view payroll",
            ]),
            link(
                "pricing-engine",
                "Pricing Engine",
                "calculator",
                "/pricing-engine",
                ["view pricing"],
            ),
        ],
    },

    {
        id: "reports",
        label: "Reports",
        ...financeStaffOnly,
        items: [
            {
                ...link("reports", "Reports", "chart", "/reports", [
                    "view reports",
                ]),
                matchRoutes: ["/reports", "/reports/:slug"],
            },
        ],
    },
    {
        id: "system",
        label: "System",
        permissions: ["view logs", "view trash items", "view users", "manage settings"],
        ...operationalAdminOnly,
        items: [
            {
                id: "operations", label: "Operations", icon: "logs", route: "/logs", matchRoutes: ["/logs", "/trash"], permissions: ["view logs", "view trash items"],
            },
            {
                id: "administration", label: "Administration", icon: "settings", route: "/users", matchRoutes: ["/users", "/settings"], permissions: ["view users", "manage settings"],
            },
        ],
    },
];

export type SidebarOrder = { sections?: string[]; menus?: Record<string, string[]>; tabs?: Record<string, string[]> };

export const orderSidebarSections = (sections: MenuSection[], order?: SidebarOrder): MenuSection[] => {
    const sort = <T extends { id: string }>(items: T[], ids?: string[]) => {
        const rank = new Map((ids || []).map((id, index) => [id, index]));
        return [...items].sort((a, b) => (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER));
    };
    return sort(sections, order?.sections).map(section => ({
        ...section,
        items: sort(section.items, order?.menus?.[section.id]).map(item => {
            const group = Object.entries(GROUP_MENU_IDS).find(([, id]) => id === item.id)?.[0];
            const tabs = group ? GROUPS[group] : undefined;
            if (!tabs) return item;
            const orderedTabs = sort(tabs.map(tab => ({ id: tab.path, ...tab })), order?.tabs?.[item.id]);
            // Keep route matching aligned with all tabs while preserving configured landing route.
            return { ...item, matchRoutes: tabs.map(tab => tab.path), tabOrder: orderedTabs.map(tab => tab.path) };
        }),
    }));
};

const canSee = (
    entry: SidebarAccess,
    access: SidebarAccessChecker,
): boolean => {
    if (entry.permissions?.length && ["operations", "administration"].includes((entry as MenuItem).id)) return entry.permissions.some(permission => access.hasAnyPermission([permission]));
    if (
        entry.permissions?.length &&
        !access.hasAnyPermission(entry.permissions)
    )
        return false;
    if (entry.roles?.length && !access.hasAnyRole(entry.roles)) return false;
    return (
        !entry.excludeRoles?.length || !access.hasAnyRole(entry.excludeRoles)
    );
};

const visibleItem = (
    item: MenuItem,
    access: SidebarAccessChecker,
): MenuItem | null => {
    if (!canSee(item, access)) return null;
    const children = item.children
        ?.map((child) => visibleItem(child, access))
        .filter((child): child is MenuItem => !!child);
    if (item.children && !children?.length && !item.route) return null;
    return children ? { ...item, children } : item;
};

/** Sections vanish automatically when role/permission filtering leaves no items. */
export const visibleSidebarSections = (
    access: SidebarAccessChecker,
): MenuSection[] =>
    sidebarSections
        .filter((section) => canSee(section, access))
        .map((section) => ({
            ...section,
            items: section.items
                .map((item) => visibleItem(item, access))
                .filter((item): item is MenuItem => !!item),
        }))
        .filter((section) => section.items.length > 0);

/** A module may begin on any allowed tab; retain the current convenience without hard-coded menu rules. */
export const resolvedItemRoute = (
    item: MenuItem,
    hasPermission: (permission: string) => boolean,
): string | undefined =>
    item.matchRoutes?.find(
        (route) =>
            !TAB_VIEW_PERMISSIONS[route] ||
            hasPermission(TAB_VIEW_PERMISSIONS[route]),
    ) || item.route;

export const sidebarPaths = (): Set<string> => {
    const paths = new Set<string>();
    const collect = (item: MenuItem) => {
        if (item.route) paths.add(item.route);
        item.children?.forEach(collect);
    };
    sidebarSections.forEach((section) => section.items.forEach(collect));
    return paths;
};

const patternMatchesPath = (pattern: string, pathname: string): boolean => {
    if (pattern === pathname) return true;
    const expression =
        "^" +
        pattern
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/:[^/]+/g, "[^/]+") +
        "$";
    return new RegExp(expression).test(pathname);
};

/** Exactly one deepest, longest route match wins. Index routes therefore never match by prefix. */
export const activeMenuItemId = (
    sections: MenuSection[],
    pathname: string,
): string | undefined => {
    let active: { id: string; length: number; depth: number } | undefined;
    const visit = (item: MenuItem, depth: number) => {
        for (const route of item.matchRoutes ||
            (item.route ? [item.route] : [])) {
            if (
                patternMatchesPath(route, pathname) &&
                (!active ||
                    route.length > active.length ||
                    (route.length === active.length && depth > active.depth))
            ) {
                active = { id: item.id, length: route.length, depth };
            }
        }
        item.children?.forEach((child) => visit(child, depth + 1));
    };
    sections.forEach((section) =>
        section.items.forEach((item) => visit(item, 0)),
    );
    return active?.id;
};

export const sectionContainsItem = (
    section: MenuSection,
    itemId: string | undefined,
): boolean => {
    const contains = (item: MenuItem): boolean =>
        item.id === itemId || !!item.children?.some(contains);
    return !!itemId && section.items.some(contains);
};
