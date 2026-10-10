/* Every record-based page (pages/EntityPage.tsx), grouped by sidebar menu. */
import { ACADEMIC_MODULES } from "./academics";
import { ATTENDANCE_MODULES } from "./attendance";
import { ENROLLMENT_MODULES } from "./enrollments";
import { EXAM_MODULES } from "./exams";
import { FINANCE_MODULES } from "./finance";
import { STAFF_MODULES } from "./staff";
import { STUDENT_MODULES } from "./students";
import { NOTICE_MODULES } from "./notices";
import type { EntityConfig } from "./types";
import { money, personName } from "./helpers";

export * from "./types";
export { addressLabel, choice } from "./helpers";
export { GROUPS, MOVED_PATHS, PATHS } from "./groups";

export const ENTITIES: EntityConfig[] = [
    ...STUDENT_MODULES,
    ...ACADEMIC_MODULES,
    ...ENROLLMENT_MODULES,
    ...STAFF_MODULES,
    ...ATTENDANCE_MODULES,
    ...EXAM_MODULES,
    ...FINANCE_MODULES,
    ...NOTICE_MODULES,
];

export const entityForPath = (path: string) => ENTITIES.find(e => e.path === path);
export { personName, money as formatMoney };
