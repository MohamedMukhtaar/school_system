/* Pages of each sidebar menu, shown as module tabs when the sidebar has no submenu for them.
   Labels are the page titles and the sidebar menu names (one name per page everywhere). */
export const PATHS = {
    students: "/students", parents: "/students/parents", addresses: "/students/addresses",
    academicYears: "/academics", terms: "/academics/terms", levels: "/academics/levels", classes: "/academics/classes", subjects: "/academics/subjects", rooms: "/academics/rooms", shifts: "/academics/shifts", periods: "/academics/periods",
    studentEnrollments: "/enrollments/students", teacherClasses: "/enrollments/teachers", formMasters: "/enrollments/form-masters", classLeaders: "/enrollments/class-leaders", classChanges: "/enrollments/class-changes",
    classTimetable: "/academics/class-timetable", teacherTimetable: "/academics/teacher-timetable",
    teachers: "/teachers", staff: "/staff",
    studentAttendance: "/attendance/students", staffAttendance: "/attendance/staff", leaveRequests: "/attendance/leaves",
    exams: "/exams", examSchedules: "/exams/schedules", examSeating: "/exams/seating", examAttendance: "/exams/attendance", examResults: "/exams/results", reportCards: "/exams/report-cards",
    certificates: "/exams/certificates",
    studentCharges: "/finance/charges", studentPayments: "/finance/fees",
    expenses: "/expenses", expenseCategories: "/expenses/categories", expensePayments: "/expenses/payments",
    payroll: "/payroll",
    notices: "/notices",
} as const;

const tab = (label: string, path: string) => ({ label, path });

export const GROUPS: Record<string, { label: string; path: string }[]> = {
    students: [tab("Students", PATHS.students), tab("Parents", PATHS.parents), tab("Addresses", PATHS.addresses)],
    academics: [
        tab("Academic Years", PATHS.academicYears), tab("Terms", PATHS.terms), tab("Levels", PATHS.levels), tab("Classes", PATHS.classes),
        tab("Subjects", PATHS.subjects), tab("Rooms", PATHS.rooms), tab("Shifts", PATHS.shifts), tab("Periods", PATHS.periods),
    ],
    enrollments: [tab("Student Enrollments", PATHS.studentEnrollments), tab("Class Changes", PATHS.classChanges), tab("Teacher Classes", PATHS.teacherClasses), tab("Form Masters", PATHS.formMasters), tab("Class Leaders", PATHS.classLeaders)],
    timetable: [tab("Class Timetable", PATHS.classTimetable), tab("Teacher Timetable", PATHS.teacherTimetable)],
    staff: [tab("Teachers", PATHS.teachers), tab("Staff", PATHS.staff)],
    attendance: [tab("Student Attendance", PATHS.studentAttendance), tab("Staff Attendance", PATHS.staffAttendance), tab("Leave Requests", PATHS.leaveRequests)],
    exams: [
        tab("Exams", PATHS.exams), tab("Exam Schedules", PATHS.examSchedules), tab("Exam Seating", PATHS.examSeating), tab("Exam Attendance", PATHS.examAttendance),
        tab("Exam Results", PATHS.examResults), tab("Report Cards", PATHS.reportCards), tab("Certificates", PATHS.certificates),
    ],
    finance: [tab("Student Charges", PATHS.studentCharges), tab("Student Payments", PATHS.studentPayments)],
    expenses: [tab("Expenses", PATHS.expenses), tab("Expense Categories", PATHS.expenseCategories), tab("Expense Payments", PATHS.expensePayments)],
    payroll: [tab("Payroll", PATHS.payroll)],
    notices: [tab("Notices", PATHS.notices)],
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
