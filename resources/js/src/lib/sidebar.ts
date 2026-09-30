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
        title: "academics",
        icon: "school",
        children: [
            { title: "Academics", path: "/academics" },
            { title: "Levels", path: "/academics/levels" },
            { title: "Classes", path: "/academics/classes" },
            { title: "Subjects", path: "/academics/subjects" },
            { title: "Subject Classes", path: "/academics/subject-classes" },
        ],
    },
    {
        title: "timetable",
        icon: "clock",
        children: [
            { title: "Class Timetable", path: "/academics/class-timetable" },
            { title: "Teacher Timetable", path: "/academics/teacher-timetable" },
        ],
    },
    {
        title: "students",
        icon: "users",
        path: "/students",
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
            { title: "Exams", path: "/exams" },
            { title: "Exam Registrations", path: "/exams/registrations" },
            { title: "Schedules", path: "/exams/schedules" },
            { title: "Results & Report Cards", path: "/exams/results" },
            { title: "Grades", path: "/exams/grades" },
        ],
    },
    {
        title: "expenses",
        icon: "settings",
        path: "/expenses",
    },
    {
        title: "finance",
        icon: "settings",
        children: [
            { title: "Fee Collection", path: "/finance/fees" },
            { title: "Fee Structure", path: "/finance/structure" },
        ],
    },
    {
        title: "reports",
        icon: "chart",
        children: [
            { title: "All Reports", path: "/reports" },
            { title: "Student Register", path: "/reports/student-register" },
            { title: "Class Performance", path: "/reports/class-performance" },
            { title: "Merit List", path: "/reports/merit-list" },
            { title: "Students At Risk", path: "/reports/at-risk" },
            { title: "Attendance Summary", path: "/reports/attendance-summary" },
            { title: "Teacher Workload", path: "/reports/teacher-workload" },
            { title: "Fee Collection", path: "/reports/fee-collection" },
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
        path: "/users",
        permissions: ["view users"],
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
