/* Examinations, matching their tables:
   exams (+ exam_settings: max / pass marks and weight), exam_schedules,
   exam_attendance (who sat each paper), results (marks), report_cards (one per student and term) and certificates. */
import { apiId, cap, lower, RemoteRow, RemoteStore } from "../remote";
import { day, dbId, dbIdByName, num, orNull, text, time, today, ui, who } from "./convert";
import { academicYears, rooms, subjects, terms, yearUi } from "./lookups";
import { classes, students } from "./academics";

/** exams.type */
export const EXAM_TYPES = ["Midterm", "Final", "Quiz", "Monthly", "Mock"];
/** exams.status */
export const EXAM_STATUSES = ["Scheduled", "Ongoing", "Completed", "Cancelled"];
/** exam_schedules.status */
export const SCHEDULE_STATUSES = ["Scheduled", "Ongoing", "Completed", "Cancelled"];

export const exams = new RemoteStore<RemoteRow>({
    resource: "exams",
    deps: () => [academicYears, terms],
    toUi: r => {
        const setting = r.exam_settings?.[0] || {};
        return {
            id: String(r.id), apiId: r.id, name: text(r.name), type: cap(r.type) || "Midterm", academicYear: yearUi(r.academic_year_id), term: ui(terms, r.term_id),
            termName: terms.byApi(r.term_id)?.name || "",
            startDate: day(r.start_date), endDate: day(r.end_date), maxMarks: num(setting.max_mark) || 100, passMarks: num(setting.pass_mark ?? 50),
            weight: num(setting.weight_percent ?? 100), status: cap(r.status) || "Scheduled", description: text(r.description), ...who(r),
        };
    },
    toApi: u => ({
        name: u.name, type: lower(u.type) || "midterm", academic_year_id: dbId(academicYears, u.academicYear), term_id: dbId(terms, u.term),
        start_date: u.startDate || today(), end_date: u.endDate || u.startDate || today(), status: lower(u.status) || "scheduled", description: orNull(u.description),
        max_marks: num(u.maxMarks) || 100, pass_marks: num(u.passMarks), weight_percent: u.weight === undefined || u.weight === "" ? 100 : num(u.weight),
    }),
});

export const examSchedules = new RemoteStore<RemoteRow>({
    resource: "exam-schedules",
    deps: () => [exams, classes, subjects],
    toUi: r => ({
        id: String(r.id), examId: ui(exams, r.exam_id), classId: ui(classes, r.class_id), subject: subjects.byApi(r.subject_id)?.name || "", date: day(r.exam_date),
        startTime: time(r.start_time), endTime: time(r.end_time), status: cap(r.status) || "Scheduled", notes: text(r.notes), ...who(r),
    }),
    toApi: u => ({
        exam_id: dbId(exams, u.examId), class_id: dbId(classes, u.classId), subject_id: dbIdByName(subjects, u.subject), exam_date: u.date, start_time: u.startTime,
        end_time: u.endTime, status: lower(u.status) || "scheduled", notes: orNull(u.notes),
    }),
});

/** Table exam_attendance: who sat each paper (Exam Attendance screen, saved per paper with /bulk). */
export const examAttendance = new RemoteStore<RemoteRow>({
    resource: "exam-attendance",
    deps: () => [examSchedules, students],
    bulk: true,
    toUi: r => ({ id: String(r.id), scheduleId: ui(examSchedules, r.exam_schedule_id), studentId: ui(students, r.student_id), status: cap(r.status), remark: text(r.remarks) }),
    toApi: u => ({ exam_schedule_id: dbId(examSchedules, u.scheduleId), student_id: dbId(students, u.studentId), status: lower(u.status) || "present", remarks: orNull(u.remark) }),
});

/** Marks (table results); grade, points and pass are worked out by the server from the grading system. */
export const results = new RemoteStore<RemoteRow>({
    resource: "results",
    deps: () => [exams, students, subjects, classes],
    bulk: true,
    toUi: r => ({
        id: String(r.id), examId: ui(exams, r.exam_id), studentId: ui(students, r.student_id), subject: subjects.byApi(r.subject_id)?.name || "", marks: num(r.marks_obtained),
        maxMarks: num(r.max_marks), grade: text(r.grade), points: num(r.points), passed: !!r.is_pass, remarks: text(r.remarks),
    }),
    toApi: u => {
        const exam = exams.rows.find(e => e.id === u.examId), student = students.rows.find(s => s.id === u.studentId);
        return {
            exam_id: exam ? apiId(exam) : null, student_id: student ? apiId(student) : null, subject_id: dbIdByName(subjects, u.subject), marks_obtained: num(u.marks),
            max_marks: num(exam?.maxMarks) || 100, class_id: dbId(classes, student?.classId), ...(u.remarks !== undefined ? { remarks: orNull(u.remarks) } : {}),
        };
    },
});

/** Table report_cards: built by the server from the term's marks (POST /report-cards/generate); remarks and status are edited here. */
export const reportCards = new RemoteStore<RemoteRow>({
    resource: "report-cards",
    deps: () => [students, classes, academicYears, terms],
    toUi: r => ({
        id: String(r.id), studentId: ui(students, r.student_id), classId: ui(classes, r.class_id), academicYear: yearUi(r.academic_year_id), termId: String(r.term_id ?? ""),
        term: terms.byApi(r.term_id)?.name || "", totalMarks: num(r.total_marks), totalMax: num(r.total_max), average: num(r.average_percent), totalPoints: num(r.total_points),
        gpa: num(r.gpa), grade: text(r.overall_grade), position: num(r.rank_in_class), outOf: num(r.total_students), teacherRemarks: text(r.teacher_remarks),
        principalRemarks: text(r.principal_remarks), status: cap(r.status) || "Draft", publishedAt: day(r.published_at), ...who(r),
    }),
    toApi: u => ({ teacher_remarks: orNull(u.teacherRemarks), principal_remarks: orNull(u.principalRemarks), status: lower(u.status) || "draft" }),
});

/** Table certificates: graduation, transcript, completion, transfer and character certificates. */
export const certificates = new RemoteStore<RemoteRow>({
    resource: "certificates",
    deps: () => [students, academicYears, classes],
    toUi: r => ({
        id: text(r.certificate_no) || String(r.id), apiId: r.id, studentId: ui(students, r.student_id), type: cap(r.type), title: text(r.title),
        academicYear: yearUi(r.academic_year_id), classId: ui(classes, r.class_id), issueDate: day(r.issue_date), gpa: num(r.gpa), division: text(r.division),
        remarks: text(r.remarks), status: cap(r.status), ...who(r),
    }),
    toApi: u => ({
        student_id: dbId(students, u.studentId), type: lower(u.type), title: u.title, academic_year_id: dbId(academicYears, u.academicYear),
        class_id: dbId(classes, u.classId), issue_date: u.issueDate, gpa: u.gpa === "" ? null : num(u.gpa), division: orNull(u.division),
        remarks: orNull(u.remarks), status: lower(u.status) || "issued",
    }),
});

/** Table exam_seating: the room and seat of every student for an exam (made by POST /exams/{id}/seating). */
export const examSeating = new RemoteStore<RemoteRow>({
    resource: "exam-seating",
    deps: () => [exams, students, classes, rooms],
    toUi: r => ({
        id: String(r.id), examId: ui(exams, r.exam_id), studentId: ui(students, r.student_id), classId: ui(classes, r.class_id),
        room: rooms.byApi(r.room_id)?.name || "", seat: num(r.seat_no),
    }),
    toApi: u => ({ exam_id: dbId(exams, u.examId), student_id: dbId(students, u.studentId), class_id: dbId(classes, u.classId), room_id: dbIdByName(rooms, u.room), seat_no: num(u.seat) }),
});
