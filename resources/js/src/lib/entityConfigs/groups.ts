/* Pages of each sidebar menu, shown as module tabs when the sidebar has no submenu for them.
   Labels are the page titles and the sidebar menu names (one name per page everywhere). */
import type { IconName } from "../../components/Icon";
export const PATHS = {
    students: "/students", studentStatus: "/students/status", studentOverview: "/students/overview", parents: "/students/parents", addresses: "/students/addresses",
    academicYears: "/academics", terms: "/academics/terms", stages: "/academics/stages", levels: "/academics/levels", classes: "/academics/classes", subjects: "/academics/subjects", rooms: "/academics/rooms", shifts: "/academics/shifts", periods: "/academics/periods",
    studentEnrollments: "/enrollments/students", teacherClasses: "/enrollments/teachers", formMasters: "/enrollments/form-masters", classLeaders: "/enrollments/class-leaders", classChanges: "/enrollments/class-changes",
    academicTransfers: "/transfers/academic", branchTransfers: "/transfers/branch", classTransfers: "/transfers/class",
    classTimetable: "/academics/class-timetable", teacherTimetable: "/academics/teacher-timetable",
    teachers: "/teachers", staff: "/staff", teacherLessons: "/teacher/lessons",
    studentAttendance: "/attendance/students", staffAttendance: "/attendance/staff", leaveRequests: "/attendance/leaves",
    exams: "/exams", examSchedules: "/exams/schedules", examSeating: "/exams/seating", examAttendance: "/exams/attendance", examResults: "/exams/results", reportCards: "/exams/report-cards",
    certificates: "/exams/certificates", onlineExams: "/exams/online", onlineExamCreate: "/exams/online/create", myOnlineExams: "/student/online-exams",
    studentCharges: "/finance/charges", studentPayments: "/finance/fees", studentTransactions: "/finance/transactions", responsibleCharges: "/finance/responsible-charges", responsiblePayments: "/finance/responsible-payments", paymentPlans: "/finance/payment-plans",
    expenses: "/expenses", expenseCategories: "/expenses/categories", expensePayments: "/expenses/payments",
    payroll: "/payroll", payrollPayments: "/payroll/payments",
    notices: "/notices",
} as const;

const tab = (label: string, path: string, icon: IconName) => ({ label, path, icon });

export const GROUPS: Record<string, { label: string; path: string; icon: IconName }[]> = {
    students: [
        tab("Students", PATHS.students, "users"),
        tab("Student Status", PATHS.studentStatus, "settings"),
        tab("Student Overview", PATHS.studentOverview, "chart"),
        tab("Parents", PATHS.parents, "parent"),
        tab("Addresses", PATHS.addresses, "building"),
    ],
    academics: [
        tab("Academic Years", PATHS.academicYears, "calendar"), tab("Terms", PATHS.terms, "book"), tab("Stages", PATHS.stages, "school"), tab("Levels", PATHS.levels, "chart"), tab("Classes", PATHS.classes, "users"),
        tab("Subjects", PATHS.subjects, "book"), tab("Rooms", PATHS.rooms, "building"), tab("Shifts", PATHS.shifts, "clock"), tab("Periods", PATHS.periods, "calendar"),
    ],
    enrollments: [tab("Student Enrollments", PATHS.studentEnrollments, "users"), tab("Teacher Classes", PATHS.teacherClasses, "school"), tab("Form Masters", PATHS.formMasters, "roles"), tab("Class Leaders", PATHS.classLeaders, "award")],
    transfers: [tab("Academic Transfer", PATHS.academicTransfers, "award"), tab("Branch Transfer", PATHS.branchTransfers, "building"), tab("Class Transfer", PATHS.classTransfers, "refresh")],
    timetable: [tab("Class Timetable", PATHS.classTimetable, "calendar"), tab("Teacher Timetable", PATHS.teacherTimetable, "clock")],
    staff: [tab("Teachers", PATHS.teachers, "school"), tab("Staff", PATHS.staff, "roles"), tab("Leave Requests", PATHS.leaveRequests, "calendar")],
    attendance: [tab("Student Attendance", PATHS.studentAttendance, "check"), tab("Staff Attendance", PATHS.staffAttendance, "clock")],
    exams: [
        tab("1. Setup", PATHS.exams, "settings"), tab("2. Schedule", PATHS.examSchedules, "calendar"), tab("3. Seating", PATHS.examSeating, "users"), tab("4. Attendance", PATHS.examAttendance, "check"),
        tab("5. Online Exams", PATHS.onlineExams, "book"), tab("6. Marks & Results", PATHS.examResults, "edit"), tab("7. Report Cards", PATHS.reportCards, "file"), tab("8. Certificates", PATHS.certificates, "award"),
    ],
    finance: [
        tab("Charges", PATHS.studentCharges, "receipt"),
        tab("Payments", PATHS.studentPayments, "money"),
        tab("Transactions", PATHS.studentTransactions, "wallet"),
        tab("Responsible Charges", PATHS.responsibleCharges, "parent"),
        tab("Responsible Payments", PATHS.responsiblePayments, "wallet"),
        tab("Payment Plans", PATHS.paymentPlans, "calendar"),
    ],
    expenses: [tab("Expense Charges", PATHS.expenses, "wallet"), tab("Expense Categories", PATHS.expenseCategories, "filter"), tab("Expense Payments", PATHS.expensePayments, "receipt")],
    payroll: [tab("Payroll Charges", PATHS.payroll, "receipt"), tab("Payroll Payments", PATHS.payrollPayments, "money")],
    notices: [tab("Notices", PATHS.notices, "bell")],
};

export const GROUP_MENU_IDS: Record<string, string> = {
    students: "students", academics: "academics", enrollments: "enrollments", transfers: "academic-transfers", timetable: "timetable",
    staff: "teachers-staff", attendance: "attendance", exams: "examinations", finance: "charges", expenses: "expenses", payroll: "payroll", notices: "notices",
    operations: "operations", administration: "administration",
    "system-operations": "operations", "system-administration": "administration",
};

export const SYSTEM_MENU_GROUPS: Record<string, { label: string; path: string; icon: IconName }[]> = {
    operations: [
        { label: "Activity Logs", path: "/logs", icon: "logs" },
        { label: "Trash", path: "/trash", icon: "trash" },
    ],
    administration: [
        { label: "Users", path: "/users", icon: "users" },
        { label: "Settings", path: "/settings", icon: "settings" },
    ],
};

export const SYSTEM_TAB_PERMISSIONS: Record<string, string> = {
    "/logs": "view logs", "/trash": "view trash items", "/users": "view users", "/settings": "manage settings",
};

/** Permission controlling each table tab. Sidebar modules and their tabs use the same permission source. */
export const TAB_VIEW_PERMISSIONS: Record<string, string> = {
    [PATHS.students]: "view students", [PATHS.studentStatus]: "view students", [PATHS.studentOverview]: "view students", [PATHS.parents]: "view responsibles", [PATHS.addresses]: "view addresses",
    [PATHS.academicYears]: "view academic years", [PATHS.terms]: "view terms", [PATHS.stages]: "view stages", [PATHS.levels]: "view levels",
    [PATHS.classes]: "view classes", [PATHS.subjects]: "view subjects", [PATHS.rooms]: "view rooms",
    [PATHS.shifts]: "view shifts", [PATHS.periods]: "view periods",
    [PATHS.studentEnrollments]: "view student enrollments", [PATHS.classChanges]: "view transfers", [PATHS.academicTransfers]: "view transfers", [PATHS.branchTransfers]: "view transfers", [PATHS.classTransfers]: "view transfers",
    [PATHS.teacherClasses]: "view teacher classes", [PATHS.formMasters]: "view class form masters", [PATHS.classLeaders]: "view class leaders",
    [PATHS.classTimetable]: "view timetable", [PATHS.teacherTimetable]: "view timetable",
    [PATHS.teachers]: "view staff", [PATHS.staff]: "view staff",
    [PATHS.studentAttendance]: "view student attendance", [PATHS.staffAttendance]: "view staff attendance", [PATHS.leaveRequests]: "view staff leaves",
    [PATHS.exams]: "view exams", [PATHS.examSchedules]: "view exam schedules", [PATHS.examSeating]: "view exam seating",
    [PATHS.examAttendance]: "view exam attendance", [PATHS.onlineExams]: "manage online exams", [PATHS.myOnlineExams]: "take online exams", [PATHS.examResults]: "view results", [PATHS.reportCards]: "view report cards", [PATHS.certificates]: "view certificates",
    [PATHS.studentCharges]: "view charges", [PATHS.studentPayments]: "view receipts", [PATHS.responsibleCharges]: "view charges", [PATHS.responsiblePayments]: "view receipts", [PATHS.paymentPlans]: "view charges",
    [PATHS.expenses]: "view expenses", [PATHS.expenseCategories]: "view expense categories", [PATHS.expensePayments]: "view expense payments",
    [PATHS.payroll]: "view payroll", [PATHS.payrollPayments]: "view payroll", [PATHS.notices]: "view notices",
};

/** Old addresses of renamed pages → their new address (bookmarks keep working). */
export const MOVED_PATHS: Record<string, string> = {
    "/class-bases": PATHS.studentEnrollments,
    "/class-bases/student-classes": PATHS.studentEnrollments,
    "/class-bases/subject-classes": PATHS.teacherClasses,
    [PATHS.classChanges]: PATHS.classTransfers,
    "/students/shifts": PATHS.shifts,
    "/expenses/charges": PATHS.expenseCategories,
    "/departments": PATHS.staff,
    "/exams/registrations": PATHS.exams,
};
