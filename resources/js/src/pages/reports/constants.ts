import { IconName } from "../../components/Icon";

/** Legacy sidebar paths map onto the new report slugs. */
export const LEGACY: Record<string, string> = {
    students: "student-register",
    attendance: "attendance-summary",
    exams: "class-performance",
    finance: "fee-collection",
    staff: "teacher-register",
};
export const CATEGORY_ICONS: Record<string, IconName> = {
    Students: "users",
    "Exams & Results": "award",
    Attendance: "calendar",
    HR: "roles",
    Fees: "money",
    Financial: "wallet",
};
