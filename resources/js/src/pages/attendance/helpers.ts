/* Shared constants of the student and staff attendance pages. */
import { Attendance as AttendanceRecord, recentSchoolDays, StaffAttendance } from "../../lib/schoolData";

export const STUDENT_STATUSES: AttendanceRecord["status"][] = ["Present", "Absent", "Late", "Excused"];
export const STAFF_STATUSES: StaffAttendance["status"][] = ["Present", "Absent", "Late", "On Leave"];

/** The most recent school day (default date of both pages). */
export const latestDay = () => recentSchoolDays(1, new Date())[0];

/** Status and remark of one student on the marking sheet. */
export type StudentMark = { status: AttendanceRecord["status"]; remark: string };
export type StudentMarks = Record<string, StudentMark>;
