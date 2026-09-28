import { MenuItem } from "../types/sidebar";

export const sidebarMenu: MenuItem[] = [
    {
        title: "dashboard",
        icon: "dashboard",
        path: "/dashboard",
        permissions: ["view dashboard"],
    },
    {
        title: "school_management",
        isSection: true,
    },
    {
        title: "students",
        icon: "users",
        children: [
            { title: "Student List", path: "/students" },
            { title: "Admissions", path: "/students/admissions" },
            { title: "Guardians", path: "/students/guardians" },
            { title: "Promotions", path: "/students/promotions" },
        ],
    },
    {
        title: "teachers_staff",
        icon: "roles",
        children: [
            { title: "Teachers", path: "/teachers" },
            { title: "Staff Directory", path: "/staff" },
            { title: "Departments", path: "/departments" },
            { title: "Payroll", path: "/payroll" },
        ],
    },
    {
        title: "academics",
        icon: "school",
        children: [
            { title: "Classes", path: "/academics/classes" },
            { title: "Subjects", path: "/academics/subjects" },
            { title: "Class Routine", path: "/academics/routine" },
            { title: "Academic Sessions", path: "/academics/sessions" },
        ],
    },
    {
        title: "attendance",
        icon: "logs",
        children: [
            { title: "Student Attendance", path: "/attendance/students" },
            { title: "Staff Attendance", path: "/attendance/staff" },
            { title: "Leave Requests", path: "/attendance/leaves" },
        ],
    },
    {
        title: "examinations",
        icon: "dashboard",
        children: [
            { title: "Exam Schedule", path: "/exams/schedule" },
            { title: "Marks & Grades", path: "/exams/marks" },
            { title: "Report Cards", path: "/exams/reports" },
        ],
    },
    {
        title: "finance",
        icon: "settings",
        children: [
            { title: "Fee Collection", path: "/finance/fees" },
            { title: "Fee Structure", path: "/finance/structure" },
            { title: "Expenses", path: "/finance/expenses" },
        ],
    },
    {
        title: "reports",
        icon: "logs",
        children: [
            { title: "Student Report", path: "/reports/students" },
            { title: "Attendance Report", path: "/reports/attendance" },
            { title: "Exam Report", path: "/reports/exams" },
            { title: "Finance Report", path: "/reports/finance" },
            { title: "Staff Report", path: "/reports/staff" },
        ],
    },
    {
        title: "configuration",
        isSection: true,
        permissions: ["view users", "manage settings", "view organizations"],
    },
    {
        title: "users",
        icon: "users",
        children: [
            { title: "All Users", path: "/users", permissions: ["view users"] },
            { title: "Roles & Permissions", path: "/roles", permissions: ["view roles"] },
        ],
        permissions: ["view users", "view roles"],
    },
    {
        title: "settings",
        icon: "settings",
        path: "/settings",
        permissions: ["manage settings"],
    },
    {
        title: "system_monitoring",
        isSection: true,
        permissions: ["view logs", "view trash items"],
    },
    {
        title: "logs",
        icon: "logs",
        path: "/logs",
        permissions: ["view logs"],
    },
    {
        title: "trash_items",
        icon: "trash",
        path: "/trash",
        permissions: ["view trash items"],
    },
];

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
    const mockHasAnyPermission = (requiredPermissions: string[]): boolean => {
        return requiredPermissions.some((permission) =>
            userPermissions.includes(permission)
        );
    };

    return cleanEmptySections(
        filterMenuByPermissions(sidebarMenu, mockHasAnyPermission)
    );
};
