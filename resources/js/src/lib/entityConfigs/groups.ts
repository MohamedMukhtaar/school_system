/* Pages of each sidebar menu, shown as module tabs when the sidebar has no submenu for them.
   Labels are the page titles and the sidebar menu names (one name per page everywhere). */
export const PATHS = {
    students: "/students", parents: "/students/parents", addresses: "/students/addresses",
    academicYears: "/academics", terms: "/academics/terms", stages: "/academics/stages", levels: "/academics/levels", classes: "/academics/classes", subjects: "/academics/subjects", rooms: "/academics/rooms", shifts: "/academics/shifts", periods: "/academics/periods",
    studentEnrollments: "/enrollments/students", teacherClasses: "/enrollments/teachers", formMasters: "/enrollments/form-masters", classLeaders: "/enrollments/class-leaders", classChanges: "/enrollments/class-changes",
    classTimetable: "/academics/class-timetable", teacherTimetable: "/academics/teacher-timetable",
    teachers: "/teachers", staff: "/staff",
    studentAttendance: "/attendance/students", staffAttendance: "/attendance/staff", leaveRequests: "/attendance/leaves",
    exams: "/exams", examSchedules: "/exams/schedules", examSeating: "/exams/seating", examAttendance: "/exams/attendance", examResults: "/exams/results", reportCards: "/exams/report-cards",
    certificates: "/exams/certificates",
    studentCharges: "/finance/charges", studentPayments: "/finance/fees", studentTransactions: "/finance/transactions",
    expenses: "/expenses", expenseCategories: "/expenses/categories", expensePayments: "/expenses/payments",
    payroll: "/payroll",
    notices: "/notices",
} as const;

const tab = (label: string, path: string) => ({ label, path });

export const GROUPS: Record<string, { label: string; path: string }[]> = {
    students: [tab("Students", PATHS.students), tab("Parents", PATHS.parents), tab("Addresses", PATHS.addresses)],
    academics: [
        tab("Academic Years", PATHS.academicYears), tab("Terms", PATHS.terms), tab("Stages", PATHS.stages), tab("Levels", PATHS.levels), tab("Classes", PATHS.classes),
        tab("Subjects", PATHS.subjects), tab("Rooms", PATHS.rooms), tab("Shifts", PATHS.shifts), tab("Periods", PATHS.periods),
    ],
    enrollments: [tab("Student Enrollments", PATHS.studentEnrollments), tab("Teacher Classes", PATHS.teacherClasses), tab("Form Masters", PATHS.formMasters), tab("Class Leaders", PATHS.classLeaders), tab("Class Changes", PATHS.classChanges)],
    timetable: [tab("Class Timetable", PATHS.classTimetable), tab("Teacher Timetable", PATHS.teacherTimetable)],
    staff: [tab("Teachers", PATHS.teachers), tab("Staff", PATHS.staff), tab("Leave Requests", PATHS.leaveRequests)],
    attendance: [tab("Student Attendance", PATHS.studentAttendance), tab("Staff Attendance", PATHS.staffAttendance)],
    exams: [
        tab("1. Setup", PATHS.exams), tab("2. Schedule", PATHS.examSchedules), tab("3. Seating", PATHS.examSeating), tab("4. Attendance", PATHS.examAttendance),
        tab("5. Marks & Results", PATHS.examResults), tab("6. Report Cards", PATHS.reportCards), tab("7. Certificates", PATHS.certificates),
    ],
    finance: [tab("Student Charges", PATHS.studentCharges), tab("Student Payments", PATHS.studentPayments), tab("Transactions", PATHS.studentTransactions)],
    expenses: [tab("Expenses", PATHS.expenses), tab("Expense Categories", PATHS.expenseCategories), tab("Expense Payments", PATHS.expensePayments)],
    payroll: [tab("Payroll", PATHS.payroll)],
    notices: [tab("Notices", PATHS.notices)],
};

/** Permission controlling each table tab. Sidebar modules and their tabs use the same permission source. */
export const TAB_VIEW_PERMISSIONS: Record<string, string> = {
    [PATHS.students]: "view students", [PATHS.parents]: "view responsibles", [PATHS.addresses]: "view addresses",
    [PATHS.academicYears]: "view academic years", [PATHS.terms]: "view terms", [PATHS.stages]: "view stages", [PATHS.levels]: "view levels",
    [PATHS.classes]: "view classes", [PATHS.subjects]: "view subjects", [PATHS.rooms]: "view rooms",
    [PATHS.shifts]: "view shifts", [PATHS.periods]: "view periods",
    [PATHS.studentEnrollments]: "view student enrollments", [PATHS.classChanges]: "view transfers",
    [PATHS.teacherClasses]: "view teacher classes", [PATHS.formMasters]: "view class form masters", [PATHS.classLeaders]: "view class leaders",
    [PATHS.classTimetable]: "view timetable", [PATHS.teacherTimetable]: "view timetable",
    [PATHS.teachers]: "view staff", [PATHS.staff]: "view staff",
    [PATHS.studentAttendance]: "view student attendance", [PATHS.staffAttendance]: "view staff attendance", [PATHS.leaveRequests]: "view staff leaves",
    [PATHS.exams]: "view exams", [PATHS.examSchedules]: "view exam schedules", [PATHS.examSeating]: "view exam seating",
    [PATHS.examAttendance]: "view exam attendance", [PATHS.examResults]: "view results", [PATHS.reportCards]: "view report cards", [PATHS.certificates]: "view certificates",
    [PATHS.studentCharges]: "view charges", [PATHS.studentPayments]: "view receipts",
    [PATHS.expenses]: "view expenses", [PATHS.expenseCategories]: "view expense categories", [PATHS.expensePayments]: "view expense payments",
    [PATHS.payroll]: "view payroll", [PATHS.notices]: "view notices",
};

/** Old addresses of renamed pages → their new address (bookmarks keep working). */
export const MOVED_PATHS: Record<string, string> = {
    "/class-bases": PATHS.studentEnrollments,
    "/class-bases/student-classes": PATHS.studentEnrollments,
    "/class-bases/subject-classes": PATHS.teacherClasses,
    "/students/shifts": PATHS.shifts,
    "/expenses/charges": PATHS.expenseCategories,
    "/departments": PATHS.staff,
    "/exams/registrations": PATHS.exams,
};
