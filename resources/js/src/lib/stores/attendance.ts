/* Student attendance, staff attendance and leave requests (table staff_leaves also holds student leave). */
import { cap, lower, RemoteRow, RemoteStore } from "../remote";
import { day, dbId, dbIdByName, orNull, text, time, ui, who } from "./convert";
import { classes, students } from "./academics";
import { employeeDb, employeeUi, staff, teachers } from "./people";
import { academicYears, subjects, terms } from "./lookups";

export const attendance = new RemoteStore<RemoteRow>({
    resource: "student-attendance",
    deps: () => [students, classes, academicYears, terms, subjects, teachers, staff],
    bulk: true,
    toUi: r => ({ id: String(r.id), date: day(r.attendance_date), studentId: ui(students, r.student_id), classId: ui(classes, r.class_id),
        academicYear: ui(academicYears, r.academic_year_id), term: ui(terms, r.term_id), subject: subjects.byApi(r.subject_id)?.name || "",
        teacherId: employeeUi(r.staff_id), period: Number(r.period_no || 0), status: cap(r.status), remark: text(r.remarks), recordedAt: text(r.updated_at || r.created_at) }),
    toApi: u => ({
        student_id: dbId(students, u.studentId), class_id: dbId(classes, u.classId), academic_year_id: dbId(academicYears, u.academicYear),
        term_id: dbId(terms, u.term), subject_id: dbIdByName(subjects, u.subject), staff_id: employeeDb(u.teacherId),
        attendance_date: u.date, period_no: Number(u.period || 0), status: lower(u.status) || "present", remarks: orNull(u.remark),
    }),
});

const STAFF_PRESENCE: Record<string, string> = { present: "Present", absent: "Absent", late: "Late", leave: "On Leave", half_day: "Present" };
export const staffAttendance = new RemoteStore<RemoteRow>({
    resource: "staff-attendance",
    deps: () => [teachers, staff],
    bulk: true,
    toUi: r => ({
        id: String(r.id), date: day(r.attendance_date), employeeId: employeeUi(r.staff_id), checkIn: time(r.check_in), checkOut: time(r.check_out),
        status: STAFF_PRESENCE[r.status] || "Present",
    }),
    toApi: u => ({
        staff_id: employeeDb(u.employeeId), attendance_date: u.date, check_in: orNull(u.checkIn), check_out: orNull(u.checkOut),
        status: u.status === "On Leave" ? "leave" : lower(u.status) || "present",
    }),
});

const LEAVE_TYPES: Record<string, string> = { sick: "Sick Leave", annual: "Annual Leave", family: "Family Event", maternity: "Maternity Leave", unpaid: "Other", other: "Other" };
export const leaves = new RemoteStore<RemoteRow>({
    resource: "staff-leaves",
    deps: () => [students, teachers, staff],
    toUi: r => ({
        id: String(r.id), applicantId: r.student_id ? ui(students, r.student_id) : employeeUi(r.staff_id), leaveType: LEAVE_TYPES[r.leave_type] || "Other",
        startDate: day(r.start_date), endDate: day(r.end_date), reason: text(r.reason), status: cap(r.status), approvedBy: text(r.approved_by_user?.name), approvedAt: day(r.approved_at), ...who(r),
    }),
    toApi: u => {
        const studentId = dbId(students, u.applicantId);
        return {
            student_id: studentId, staff_id: studentId ? null : employeeDb(u.applicantId), leave_type: Object.keys(LEAVE_TYPES).find(k => LEAVE_TYPES[k] === u.leaveType) || "other",
            start_date: u.startDate, end_date: u.endDate, reason: orNull(u.reason), status: lower(u.status) || "pending",
        };
    },
});
