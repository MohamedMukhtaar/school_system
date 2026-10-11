/* Classes, students, student enrollments, teacher classes and the timetable. */
import { cap, Json, lower, RemoteRow, RemoteStore } from "../remote";
import { ACADEMIC_YEAR, PERIODS } from "../schoolData";
import { day, dbId, dbIdByName, fullName, num, orNull, placeLabel, splitName, Store, text, time, ui, who } from "./convert";
import { academicYears, addresses, levels, parents, rooms, shifts, subjects, terms, yearUi } from "./lookups";
import { employeeDb, employeeUi, staff, teachers } from "./people";

export const classes = new RemoteStore<RemoteRow>({
    resource: "classes",
    query: "sort_direction=asc",
    deps: () => [academicYears, levels, rooms, shifts, teachers, staff],
    toUi: r => ({
        id: text(r.code) || String(r.id), apiId: r.id, name: text(r.name), academicYear: yearUi(r.academic_year_id), level: levels.byApi(r.level_id)?.name || "",
        section: text(r.section), room: rooms.byApi(r.room_id)?.name || "", capacity: num(r.capacity), order: num(r.order_no), description: text(r.description),
        shift: shifts.byApi(r.shift_id)?.name || "", status: r.status === "active" ? "Active" : "Inactive", ...who(r),
    }),
    toApi: u => ({
        code: u.id, name: u.name, academic_year_id: dbId(academicYears, u.academicYear || ACADEMIC_YEAR), level_id: dbIdByName(levels, u.level), section: orNull(u.section), room_id: dbIdByName(rooms, u.room), shift_id: dbIdByName(shifts, u.shift),
        capacity: num(u.capacity), order_no: num(u.order), description: orNull(u.description), status: lower(u.status) || "active",
    }),
});

const STUDENT_STATUS: Record<string, string> = { active: "Active", graduated: "Graduated", transferred: "Transferred", dropped: "Dropped" };
export const students = new RemoteStore<RemoteRow>({
    resource: "students",
    deps: () => [classes, parents, addresses],
    toUi: r => {
        const cls = classes.byApi(r.current_enrollment?.class_id), parent = parents.byApi(r.responsible_id);
        return {
            id: text(r.admission_no) || String(r.id), apiId: r.id, name: fullName(r), gender: cap(r.gender), pob: text(r.pob), parentId: r.responsible_id ? String(r.responsible_id) : "",
            addressId: r.address_id ? String(r.address_id) : "", level: cls?.level || "", classId: cls?.id || "", guardian: parent?.name || "", guardianPhone: parent?.phone || "",
            dob: day(r.dob), bloodGroup: text(r.blood_group), phone: text(r.phone), email: text(r.email), address: placeLabel(addresses.byApi(r.address_id)),
            motherName: text(r.mother_name), motherPhone: text(r.mother_phone), busFee: num(r.bus_fee), admissionDate: day(r.admission_date),
            status: STUDENT_STATUS[r.status] || "Inactive", photo: r.photo || undefined, statusReason: text(r.status_reason), statusDate: day(r.status_date), ...who(r),
        };
    },
    toApi: u => ({
        ...splitName(u.name), gender: lower(u.gender) || "male", dob: orNull(u.dob), pob: orNull(u.pob), phone: orNull(u.phone), email: orNull(u.email), photo: orNull(u.photo),
        responsible_id: dbId(parents, u.parentId), address_id: dbId(addresses, u.addressId), blood_group: orNull(u.bloodGroup), mother_name: orNull(u.motherName),
        mother_phone: orNull(u.motherPhone), bus_fee: num(u.busFee), admission_date: orNull(u.admissionDate), status: lower(u.status) || "active",
        status_reason: orNull(u.statusReason), status_date: orNull(u.statusDate), class_id: dbId(classes, u.classId),
    }),
});

/** Table student_enrollments (screen: Student Enrollments). */
export const enrollments = new RemoteStore<RemoteRow>({
    resource: "student-enrollments",
    deps: () => [academicYears, students, classes],
    bulk: true,
    toUi: r => ({
        id: String(r.id), academicYear: yearUi(r.academic_year_id), studentId: ui(students, r.student_id), classId: ui(classes, r.class_id), rollNo: num(r.roll_no) || "",
        status: cap(r.status), ...who(r),
    }),
    toApi: u => ({
        academic_year_id: dbId(academicYears, u.academicYear), student_id: dbId(students, u.studentId), class_id: dbId(classes, u.classId), roll_no: orNull(u.rollNo),
        status: lower(u.status) || "active",
    }),
});

/** Table teacher_classes (screen: Teacher Classes): who teaches each subject in each class. */
export const subjectClasses = new RemoteStore<RemoteRow>({
    resource: "teacher-classes",
    deps: () => [academicYears, classes, subjects, teachers, staff],
    toUi: r => ({
        id: String(r.id), academicYear: yearUi(r.academic_year_id), classId: ui(classes, r.class_id), subject: subjects.byApi(r.subject_id)?.name || "",
        teacherId: employeeUi(r.staff_id), periods: num(r.weekly_periods), status: cap(r.status) || "Active", ...who(r),
    }),
    toApi: u => ({
        academic_year_id: dbId(academicYears, u.academicYear), class_id: dbId(classes, u.classId), subject_id: dbIdByName(subjects, u.subject), staff_id: employeeDb(u.teacherId),
        weekly_periods: num(u.periods) || 4, status: lower(u.status) || "active",
    }),
});

export const classFormMasters = new RemoteStore<RemoteRow>({
    resource: "class-form-masters",
    deps: () => [academicYears, classes, teachers, staff],
    toUi: r => ({ id: String(r.id), academicYear: yearUi(r.academic_year_id), classId: ui(classes, r.class_id), employeeId: employeeUi(r.staff_id), role: cap(text(r.role).replaceAll("_", " ")), assignedDate: day(r.assigned_date), status: cap(r.status), ...who(r) }),
    toApi: u => ({ academic_year_id: dbId(academicYears, u.academicYear), class_id: dbId(classes, u.classId), staff_id: employeeDb(u.employeeId), role: lower(u.role).replaceAll(" ", "_"), assigned_date: orNull(u.assignedDate), status: lower(u.status) || "active" }),
});

export const classLeaders = new RemoteStore<RemoteRow>({
    resource: "class-leaders",
    deps: () => [academicYears, classes, students],
    toUi: r => ({ id: String(r.id), academicYear: yearUi(r.academic_year_id), classId: ui(classes, r.class_id), studentId: ui(students, r.student_id), role: cap(text(r.role).replaceAll("_", " ")), appointedDate: day(r.appointed_date), endDate: day(r.end_date), status: cap(r.status), remarks: text(r.remarks), ...who(r) }),
    toApi: u => ({ academic_year_id: dbId(academicYears, u.academicYear), class_id: dbId(classes, u.classId), student_id: dbId(students, u.studentId), role: lower(u.role).replaceAll(" ", "_"), appointed_date: orNull(u.appointedDate), end_date: orNull(u.endDate), status: lower(u.status) || "active", remarks: orNull(u.remarks) }),
});

const timeOf = (period: number, end: boolean) => {
    const range = text(PERIODS[period]?.time).match(/\d{1,2}:\d{2}/g) || [];
    return (end ? range[1] : range[0]) || (end ? "08:15" : "07:30");
};
export const timetable = new RemoteStore<RemoteRow>({
    resource: "timetable",
    deps: () => [academicYears, terms, classes, subjects, teachers, staff, rooms],
    bulk: true,
    toUi: r => ({
        id: String(r.id), academicYear: ui(academicYears, r.academic_year_id), term: ui(terms, r.term_id), classId: ui(classes, r.class_id), day: cap(r.day_of_week),
        period: Math.max(0, PERIODS.findIndex(item => item.number === num(r.period_no))), subject: subjects.byApi(r.subject_id)?.name || "", teacherId: employeeUi(r.staff_id), room: rooms.byApi(r.room_id)?.name || "",
        startTime: time(r.start_time), endTime: time(r.end_time), status: r.status === "inactive" ? "Inactive" : "Active", notes: text(r.notes), type: "lesson",
    }),
    toApi: u => {
        const period = num(u.period), subjectId = dbIdByName(subjects, u.subject);
        const schoolClass = classes.rows.find(c => c.id === u.classId);
        return {
            academic_year_id: dbId(academicYears, u.academicYear || schoolClass?.academicYear), term_id: dbId(terms, u.term), class_id: dbId(classes, u.classId),
            subject_id: subjectId, staff_id: employeeDb(u.teacherId), room_id: dbIdByName(rooms, u.room), day_of_week: lower(u.day), period_no: PERIODS[period]?.number || period + 1,
            start_time: u.startTime || timeOf(period, false), end_time: u.endTime || timeOf(period, true), status: lower(u.status) || "active", notes: orNull(u.notes),
        };
    },
});
/** The timetable screen saves the whole week at once. */
(timetable as Store & { replaceAllRows?: (rows: RemoteRow[]) => Promise<void> }).replaceAllRows = async rows => {
    await timetable.saveMany(rows.map(({ id: _id, apiId: _api, ...rest }) => ({ ...rest, id: "" })), true);
};

/** Table transfers: class changes inside a year (type class) and promotions to the next year (type academic). */
export const classChanges = new RemoteStore<RemoteRow>({
    resource: "transfers",
    query: "filter[transfer_type]=class,academic",
    deps: () => [students, classes, academicYears],
    toUi: r => ({
        id: String(r.id), type: r.transfer_type === "academic" ? "Promotion" : "Class Change", studentId: ui(students, r.student_id),
        studentName: fullName(r.student || {}), fromClass: ui(classes, r.from_class_id), toClass: ui(classes, r.to_class_id),
        fromYear: yearUi(r.from_academic_year_id), toYear: yearUi(r.to_academic_year_id), date: day(r.transfer_date), reason: text(r.reason),
        status: r.status === "approved" ? "Done" : r.status === "rejected" ? "Undone" : "Pending", by: text(r.approved_by_user?.name),
    }),
    toApi: () => ({}),
});
