/* Row types of the school collections (each one is a table in the database). */

export type Status = "Active" | "Inactive";

export type Student = {
    id: string; name: string; gender: "Male" | "Female"; pob?: string; bloodGroup?: string; parentId?: string; addressId?: string;
    level?: string; guardianPhone?: string; classId: string; dob: string; guardian: string; phone: string;
    address: string; admissionDate: string; status: Status | "Graduated" | "Transferred" | "Dropped"; photo?: string;
    motherName?: string; motherPhone?: string; busFee?: number;
    admissionType?: "New" | "Transfer"; previousSchool?: string; hasDisability?: "Yes" | "No"; disabilityDetails?: string;
    studentCategory?: "Regular" | "Refugee";
    statusReason?: string; statusDate?: string; updatedBy?: string; statusOnly?: boolean;
};

export type Teacher = {
    id: string; userId?: string; name: string; gender: "Male" | "Female"; dob?: string; pob?: string; addressId?: string; subject: string; phone: string;
    email: string; qualification: string; joinDate: string; salary?: number; maxPeriods: number; status: Status; photo?: string;
    statusReason?: string; statusDate?: string; updatedBy?: string; statusOnly?: boolean;
};

export type SchoolClass = {
    id: string; name: string; level: string; section: string; room: string; capacity: number;
    order?: number; description?: string; shift: string; status: Status;
};

/** Table exams (+ exam_settings). status: Scheduled, Ongoing, Completed, Cancelled. */
export type Exam = {
    id: string; name: string; type?: string; academicYear?: string; term: string; termName?: string; startDate?: string; endDate?: string;
    maxMarks: number; passMarks: number; weight?: number; status: string; description?: string;
};

/** Table results (grade, points and pass are set by the server from the grading system). */
export type Result = {
    id: string; examId: string; studentId: string; subject: string; marks: number; maxMarks?: number;
    grade?: string; points?: number; passed?: boolean; remarks?: string;
};

export type GradeBand = { id: string; min: number; max: number; point: number; remark: string };

export type Slot = {
    id: string; academicYear?: string; term?: string; classId: string; day: string; period: number; subject: string; teacherId: string; room: string;
    startTime?: string; endTime?: string; status?: "Active" | "Inactive"; notes?: string; type?: "lesson";
};

export type Attendance = {
    id: string; date: string; studentId: string; classId: string; academicYear?: string; term?: string;
    subject?: string; teacherId?: string; period: number;
    status: "Present" | "Absent" | "Late" | "Excused"; remark: string; recordedAt?: string;
};

export type StaffAttendance = {
    id: string; date: string; employeeId: string; checkIn: string; checkOut: string;
    status: "Present" | "Absent" | "Late" | "On Leave";
};

/** Generic record for the simpler modules (academic years, parents, expenses, library, …). */
export type Rec = { id: string; [key: string]: string | number | undefined };

export type Collections = {
    students: Student[]; teachers: Teacher[]; classes: SchoolClass[]; exams: Exam[]; results: Result[]; grades: GradeBand[]; timetable: Slot[];
    attendance: Attendance[]; examAttendance: Rec[]; staffAttendance: StaffAttendance[];
    academicYears: Rec[]; terms: Rec[]; stages: Rec[]; levels: Rec[]; subjects: Rec[]; shifts: Rec[]; periods: Rec[]; rooms: Rec[]; staff: Rec[]; parents: Rec[]; addresses: Rec[];
    enrollments: Rec[]; subjectClasses: Rec[]; classFormMasters: Rec[]; classLeaders: Rec[]; examSchedules: Rec[]; reportCards: Rec[]; certificates: Rec[]; leaves: Rec[]; payroll: Rec[];
    feeStructure: Rec[]; studentCharges: Rec[]; feePayments: Rec[]; expenseCharges: Rec[]; expenses: Rec[]; expensePayments: Rec[];
    accounts: { id: string; [key: string]: string | number | boolean | undefined }[]; notices: Rec[];
};
export type CollectionKey = keyof Collections;

export type Row = { id: string };

/** Database collections return promises (the saved row comes back from the server). */
export type CollectionApi<T extends Row> = {
    add: (item: T) => void | Promise<T>;
    update: (item: T) => void | Promise<T>;
    remove: (id: string) => void | Promise<void>;
    removeMany: (ids: string[], reason?: string) => void | Promise<void>;
    /** Inserts new rows and replaces rows whose id already exists. Returns counts. */
    upsertMany: (items: T[]) => { created: number; updated: number } | Promise<{ created: number; updated: number }>;
    replaceAll: (items: T[]) => void | Promise<void>;
    remote?: boolean;
};
