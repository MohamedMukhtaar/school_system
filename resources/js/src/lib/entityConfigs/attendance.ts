/* Attendance menu: Leave Requests (table staff_leaves, also student leave). Student and staff attendance have their own pages. */
import { todayIso } from "../schoolData";
import { choice, endAfterStart, status } from "./helpers";
import { PATHS } from "./groups";
import type { EntityConfig } from "./types";

const days = (start: unknown, end: unknown) => Math.max(1, Math.round((new Date(String(end)).getTime() - new Date(String(start)).getTime()) / 86400000) + 1);

export const leaveRequestsModule: EntityConfig = {
    dateFilter: "startDate", key: "leaves", path: PATHS.leaveRequests, group: "staff", title: "Leave Requests", singular: "Leave Request",
    description: "Leave applications from students and staff.",
    idMode: "auto", idPrefix: "LV-", idLabel: "Request ID",
    fields: [
        { key: "applicantId", label: "Applicant", required: true, type: "select", choices: choice.people },
        { key: "leaveType", label: "Leave Type", required: true, type: "select", options: ["Sick Leave", "Annual Leave", "Family Event", "Maternity Leave", "Other"], filter: true },
        { key: "startDate", label: "Start Date", required: true, type: "date", default: () => todayIso() },
        { key: "endDate", label: "End Date", required: true, type: "date", default: () => todayIso() },
        status(["Pending", "Approved", "Rejected"]),
        { key: "reason", label: "Reason", type: "textarea", full: true, placeholder: "e.g. Medical leave" },
    ],
    extraColumns: () => [
        { key: "days", header: "Days", align: "center", value: r => days(r.startDate, r.endDate) },
        { key: "approvedBy", header: "Approved By", value: r => r.approvedBy || "—" },
    ],
    validate: endAfterStart("startDate", "endDate", "End date"),
};

export const ATTENDANCE_MODULES = [leaveRequestsModule];
