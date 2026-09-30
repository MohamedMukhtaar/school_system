// Frontend-only school data layer. Every module reads and writes these collections, which are
// seeded with linked demo records and persisted to localStorage until the backend exists.
import { useSyncExternalStore } from "react";

export type Status = "Active" | "Inactive";
export type Student = { id: string; name: string; gender: "Male" | "Female"; classId: string; dob: string; guardian: string; phone: string; email: string; address: string; admissionDate: string; status: Status; photo?: string };
export type Teacher = { id: string; name: string; gender: "Male" | "Female"; subject: string; department: string; phone: string; email: string; qualification: string; joinDate: string; maxPeriods: number; status: Status; photo?: string };
export type SchoolClass = { id: string; name: string; level: string; section: string; room: string; capacity: number; classTeacher: string; shift: string; status: Status };
export type Exam = { id: string; name: string; academicYear?: string; term: string; startDate?: string; endDate?: string; maxMarks: number; passMarks: number; status: "Draft" | "Published" };
export type Result = { id: string; examId: string; studentId: string; subject: string; marks: number };
export type GradeBand = { id: string; min: number; max: number; point: number; remark: string };
export type Slot = { id: string; classId: string; day: string; period: number; subject: string; teacherId: string; room: string; type: "lesson" | "non-teaching" };
export type Attendance = { id: string; date: string; studentId: string; classId: string; status: "Present" | "Absent" | "Late" | "Excused"; remark: string };
export type StaffAttendance = { id: string; date: string; employeeId: string; checkIn: string; checkOut: string; status: "Present" | "Absent" | "Late" | "On Leave" };
/** Generic record for the simpler modules (academic years, parents, expenses, library, …). */
export type Rec = { id: string; [key: string]: string | number | undefined };

export const ACADEMIC_YEAR = "2026/27";
export const TERMS = ["Term 1", "Term 2", "Term 3"];
export const BILLED_MONTHS = 4;
export const DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"];
export const PERIODS = [
    { label: "Period 1", time: "07:30 – 08:15" },
    { label: "Period 2", time: "08:15 – 09:00" },
    { label: "Period 3", time: "09:00 – 09:45" },
    { label: "Break", time: "09:45 – 10:05", isBreak: true },
    { label: "Period 4", time: "10:05 – 10:50" },
    { label: "Period 5", time: "10:50 – 11:35" },
    { label: "Period 6", time: "11:35 – 12:20" },
];
/** Default subjects; the live list is the "subjects" collection (see useSubjects). */
export const SUBJECTS = ["Mathematics", "English", "Somali", "Arabic", "Islamic Studies", "Science", "Social Studies", "ICT"];
export const SUBJECT_ROOMS: Record<string, string> = { Science: "Science Lab", ICT: "ICT Lab" };
export const DISTRICTS = ["Hodan", "Wadajir", "Waberi", "Hamar Weyne", "Dharkenley", "Yaqshid", "Karaan", "Howlwadaag"];

/* ------------------------------ Seed builders ----------------------------- */

const random = (seed: number) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pad = (n: number, size = 3) => String(n).padStart(size, "0");
const isoDate = (y: number, m: number, d: number) => `${y}-${pad(m, 2)}-${pad(d, 2)}`;
const phone = (n: number) => `+252 61 ${pad(100 + (n * 37) % 900)} ${pad(1000 + (n * 211) % 9000, 4)}`;
/** Local calendar date as YYYY-MM-DD (toISOString would shift to UTC). */
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
const today = () => localIso(new Date());

/** The most recent school days (Saturday–Wednesday), newest first. */
export const recentSchoolDays = (count: number, from = new Date("2026-09-29T00:00:00")) => {
    const days: string[] = [];
    const cursor = new Date(from);
    while (days.length < count) {
        const weekday = cursor.toLocaleDateString("en-US", { weekday: "long" });
        if (DAYS.includes(weekday)) days.push(localIso(cursor));
        cursor.setDate(cursor.getDate() - 1);
    }
    return days;
};

const seedAcademicYears = (): Rec[] => [
    { id: "2024/25", name: "Academic Year 2024/25", startDate: "2024-09-01", endDate: "2025-06-30", terms: 3, status: "Closed" },
    { id: "2025/26", name: "Academic Year 2025/26", startDate: "2025-09-01", endDate: "2026-06-30", terms: 3, status: "Closed" },
    { id: "2026/27", name: "Academic Year 2026/27", startDate: "2026-09-01", endDate: "2027-06-30", terms: 3, status: "Active" },
];

const seedLevels = (): Rec[] => [6, 7, 8, 9, 10, 11, 12].map((g, i) => ({ id: `LVL-${pad(g, 2)}`, name: `Grade ${g}`, code: `G${g}`, stage: g <= 8 ? "Intermediate" : "Secondary", order: i + 1, status: "Active" }));

const seedSubjects = (): Rec[] => SUBJECTS.map((name, i) => ({ id: `SUB-${pad(i + 1)}`, name, code: name.slice(0, 3).toUpperCase() + pad(101 + i, 3), type: ["ICT", "Social Studies"].includes(name) ? "Elective" : "Core", periods: [5, 5, 3, 3, 4, 4, 3, 3][i], status: "Active" }));

const seedShifts = (): Rec[] => [
    { id: "SH-01", name: "Morning", startTime: "07:30", endTime: "12:20", description: "Main school day for all grades", status: "Active" },
    { id: "SH-02", name: "Afternoon", startTime: "13:00", endTime: "17:30", description: "Afternoon classes and remedial sessions", status: "Active" },
];

const seedDepartments = (): Rec[] => [
    ["Sciences", "Academic", "TCH-001", "Block A"], ["Languages", "Academic", "TCH-003", "Block B"], ["Humanities", "Academic", "TCH-007", "Block B"],
    ["Technology", "Academic", "TCH-011", "ICT Lab"], ["Administration", "Administrative", "STF-001", "Main Office"], ["Support Services", "Administrative", "STF-005", "Ground Floor"],
].map(([name, type, head, location], i) => ({ id: `DEP-${pad(i + 1, 2)}`, name, type, head, location, status: "Active" }));

const seedTeachers = (): Teacher[] => [
    ["Mohamed Ali", "Male", "Mathematics", "Sciences", "M.Sc Mathematics"],
    ["Hodan Warsame", "Female", "Mathematics", "Sciences", "B.Ed Mathematics"],
    ["Amina Yusuf", "Female", "English", "Languages", "B.A English"],
    ["Abdirahman Jama", "Male", "English", "Languages", "B.A English"],
    ["Fadumo Hirsi", "Female", "Somali", "Languages", "B.A Somali Literature"],
    ["Sheikh Ahmed Nur", "Male", "Arabic", "Languages", "B.A Arabic"],
    ["Abdullahi Osman", "Male", "Islamic Studies", "Humanities", "B.A Sharia"],
    ["Hassan Omar", "Male", "Science", "Sciences", "B.Sc Biology"],
    ["Sahra Mohamud", "Female", "Science", "Sciences", "B.Sc Chemistry"],
    ["Ilhan Abdi", "Female", "Social Studies", "Humanities", "B.A History"],
    ["Safiya Noor", "Female", "ICT", "Technology", "B.Sc Computer Science"],
    ["Yusuf Farah", "Male", "Arabic", "Languages", "B.A Arabic"],
].map(([name, gender, subject, department, qualification], i) => ({
    id: `TCH-${pad(i + 1)}`, name, gender: gender as Teacher["gender"], subject, department, qualification,
    phone: phone(i + 3), email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@school.edu`,
    joinDate: isoDate(2018 + (i % 7), (i % 12) + 1, 5 + i), maxPeriods: 28, status: i === 11 ? "Inactive" : "Active",
}));

const seedStaff = (): Rec[] => [
    ["Abdiqani Warsame", "Male", "Administration", "Principal", 1400], ["Nasra Ali", "Female", "Administration", "Accountant", 750],
    ["Mahad Yusuf", "Male", "Administration", "Registrar", 650], ["Hamdi Osman", "Female", "Administration", "Secretary", 500],
    ["Abdi Gure", "Male", "Support Services", "Security Guard", 350], ["Faisa Nur", "Female", "Support Services", "Cleaner", 300],
    ["Omar Dahir", "Male", "Support Services", "Driver", 400], ["Leyla Hassan", "Female", "Administration", "Librarian", 450],
].map(([name, gender, department, designation, salary], i) => ({
    id: `STF-${pad(i + 1)}`, name, gender, department, designation, salary, phone: phone(i + 40),
    email: `${String(name).toLowerCase().replace(/[^a-z]+/g, ".")}@school.edu`, joinDate: isoDate(2019 + (i % 6), 1 + (i * 5) % 12, 3 + i), status: "Active",
}));

const seedClasses = (): SchoolClass[] => [
    ["G6A", "Grade 6", "A", "TCH-005"], ["G6B", "Grade 6", "B", "TCH-010"], ["G7A", "Grade 7", "A", "TCH-003"], ["G7B", "Grade 7", "B", "TCH-007"],
    ["G8A", "Grade 8", "A", "TCH-001"], ["G8B", "Grade 8", "B", "TCH-008"], ["G9A", "Grade 9", "A", "TCH-002"], ["G10A", "Grade 10", "A", "TCH-009"],
    ["G11A", "Grade 11", "A", "TCH-004"], ["G12A", "Grade 12", "A", "TCH-011"],
].map(([id, level, section, classTeacher]) => ({
    id, level, section, classTeacher, name: `${level} - ${section}`, room: `Room ${level.replace("Grade ", "")}${section}`, capacity: 35, shift: "Morning", status: "Active",
}));

const firstMale = ["Ahmed", "Ilyas", "Yusuf", "Omar", "Abdi", "Hamza", "Bilal", "Mustafe", "Khalid", "Ayub", "Liban", "Zakaria", "Sakariye", "Farhan", "Idris"];
const firstFemale = ["Ayaan", "Maryan", "Hodan", "Fadumo", "Khadija", "Ifrah", "Nimco", "Sagal", "Ubah", "Hibo", "Deeqa", "Asha", "Ruqia", "Samira", "Muna"];
const surnames = ["Mohamed", "Ahmed", "Ali", "Hassan", "Abdi", "Farah", "Warsame", "Jama", "Osman", "Nur", "Hirsi", "Egal", "Duale", "Aden", "Ismail"];

const seedStudents = (classes: SchoolClass[]): Student[] => {
    const rnd = random(2026);
    return Array.from({ length: 240 }, (_, i) => {
        const female = rnd() < 0.47;
        const first = (female ? firstFemale : firstMale)[Math.floor(rnd() * 15)];
        const father = surnames[Math.floor(rnd() * 15)];
        const cls = classes[i % classes.length];
        const grade = Number(cls.level.replace(/\D/g, ""));
        return {
            id: `STU-2026-${pad(i + 1)}`, name: `${first} ${father}`, gender: female ? "Female" : "Male", classId: cls.id,
            dob: isoDate(2026 - grade - 6, 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 27)),
            guardian: `${father} ${surnames[Math.floor(rnd() * 15)]}`, phone: phone(i + 100),
            email: `${first.toLowerCase()}.${father.toLowerCase()}${i + 1}@student.school.edu`,
            address: `${DISTRICTS[Math.floor(rnd() * 7)]}, Mogadishu`,
            admissionDate: isoDate(2026 - Math.floor(rnd() * 5), 8 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 27)),
            status: rnd() < 0.06 ? "Inactive" : "Active",
        };
    });
};

const seedParents = (students: Student[]): Rec[] => students.map((s, i) => ({
    id: `PAR-${pad(i + 1, 4)}`, name: s.guardian, studentId: s.id, relationship: i % 5 === 0 ? "Mother" : i % 7 === 0 ? "Guardian" : "Father",
    phone: s.phone, email: `${s.guardian.toLowerCase().replace(/[^a-z]+/g, ".")}@mail.so`, occupation: ["Business Owner", "Teacher", "Nurse", "Engineer", "Driver", "Civil Servant"][i % 6], status: "Active",
}));

const seedAddresses = (students: Student[]): Rec[] => students.map((s, i) => ({
    id: `ADR-${pad(i + 1, 4)}`, studentId: s.id, type: "Home", addressLine: `House ${10 + (i * 7) % 180}, Street ${1 + i % 30}`,
    district: s.address.split(",")[0], city: "Mogadishu", country: "Somalia",
}));

const seedEnrollments = (students: Student[]): Rec[] => {
    const rolls: Record<string, number> = {};
    return [...students].sort((a, b) => a.name.localeCompare(b.name)).map(s => ({ id: `ENR-${s.id.slice(-3)}`, academicYear: ACADEMIC_YEAR, studentId: s.id, classId: s.classId, rollNo: (rolls[s.classId] = (rolls[s.classId] || 0) + 1), status: s.status })).sort((a, b) => a.id.localeCompare(b.id));
};

const seedSubjectClasses = (slots: Slot[]): Rec[] => {
    const map = new Map<string, Rec>();
    slots.forEach(s => {
        const key = `${s.classId}|${s.subject}|${s.teacherId}`;
        const row = map.get(key) || { id: "", academicYear: ACADEMIC_YEAR, classId: s.classId, subject: s.subject, teacherId: s.teacherId, periods: 0, status: "Active" };
        row.periods = Number(row.periods) + 1;
        map.set(key, row);
    });
    return [...map.values()].map((row, i) => ({ ...row, id: `SC-${pad(i + 1)}` }));
};

const seedExams = (): Exam[] => [
    { id: "T1-MID", name: "Term 1 Midterm", academicYear: ACADEMIC_YEAR, term: "Term 1", startDate: "2026-10-18", endDate: "2026-10-22", maxMarks: 100, passMarks: 50, status: "Published" },
    { id: "T1-FIN", name: "Term 1 Final", academicYear: ACADEMIC_YEAR, term: "Term 1", startDate: "2026-12-12", endDate: "2026-12-17", maxMarks: 100, passMarks: 50, status: "Published" },
    { id: "OCT-MT", name: "October Monthly Test", academicYear: ACADEMIC_YEAR, term: "Term 2", startDate: "2027-01-24", endDate: "2027-01-25", maxMarks: 100, passMarks: 50, status: "Draft" },
];

const seedExamSchedules = (classes: SchoolClass[], teachers: Teacher[]): Rec[] => classes.flatMap((c, ci) => SUBJECTS.map((subject, si) => ({
    id: `ES-${c.id}-${si + 1}`, examId: "T1-FIN", classId: c.id, subject, date: isoDate(2026, 12, 12 + Math.floor(si / 2) + (si >= 4 ? 1 : 0)),
    startTime: si % 2 ? "10:30" : "08:00", endTime: si % 2 ? "12:30" : "10:00", room: c.room, invigilatorId: teachers[(ci + si) % teachers.length].id,
})));

const seedRegistrations = (students: Student[]): Rec[] => students.filter(s => s.status === "Active").map((s, i) => ({
    id: `REG-${pad(i + 1, 4)}`, examId: "OCT-MT", studentId: s.id, classId: s.classId, date: isoDate(2026, 9, 20 + (i % 9)), status: i % 11 === 0 ? "Pending" : "Approved",
}));

const seedResults = (students: Student[]): Result[] => {
    const rnd = random(77);
    return ["T1-MID", "T1-FIN"].flatMap(examId => students.filter(s => s.status === "Active").flatMap(student => {
        const ability = 45 + (Number(student.id.slice(-3)) * 37) % 50;
        return SUBJECTS.map(subject => ({ id: `${examId}|${student.id}|${subject}`, examId, studentId: student.id, subject, marks: Math.max(12, Math.min(100, Math.round(ability + (rnd() - 0.4) * 30))) }));
    }));
};

export const seedGrades = (): GradeBand[] => [
    { id: "A+", min: 90, max: 100, point: 4, remark: "Excellent" },
    { id: "A", min: 80, max: 89, point: 3.7, remark: "Very Good" },
    { id: "B", min: 70, max: 79, point: 3, remark: "Good" },
    { id: "C", min: 60, max: 69, point: 2.5, remark: "Satisfactory" },
    { id: "D", min: 50, max: 59, point: 2, remark: "Pass" },
    { id: "F", min: 0, max: 49, point: 0, remark: "Fail" },
];

const seedAttendance = (students: Student[]): Attendance[] => {
    const days = recentSchoolDays(20);
    const rnd = random(404);
    return students.flatMap(s => {
        const rate = s.status === "Inactive" ? 0.65 : 0.8 + ((Number(s.id.slice(-3)) * 53) % 20) / 100;
        return days.map(date => {
            const roll = rnd();
            const status: Attendance["status"] = roll < rate ? (roll < rate * 0.06 ? "Late" : "Present") : roll < rate + (1 - rate) * 0.2 ? "Excused" : "Absent";
            return { id: `${date}|${s.id}`, date, studentId: s.id, classId: s.classId, status, remark: "" };
        });
    });
};

const seedStaffAttendance = (teachers: Teacher[], staff: Rec[]): StaffAttendance[] => {
    const rnd = random(505);
    const people = [...teachers.filter(t => t.status === "Active").map(t => t.id), ...staff.map(s => s.id)];
    return recentSchoolDays(10).flatMap(date => people.map(id => {
        const roll = rnd();
        const status: StaffAttendance["status"] = roll < 0.82 ? "Present" : roll < 0.9 ? "Late" : roll < 0.95 ? "On Leave" : "Absent";
        const late = status === "Late";
        return { id: `${date}|${id}`, date, employeeId: id, checkIn: status === "Present" || late ? `0${7 + (late ? 1 : 0)}:${pad(Math.floor(rnd() * 25) + (late ? 5 : 5), 2)}` : "", checkOut: status === "Present" || late ? `12:${pad(20 + Math.floor(rnd() * 30), 2)}` : "", status };
    }));
};

const seedFeeStructure = (levels: Rec[]): Rec[] => levels.flatMap((l, i) => {
    const grade = Number(String(l.code).replace(/\D/g, ""));
    return [
        { id: `FEE-${pad(i * 3 + 1)}`, name: "Tuition Fee", level: l.name, academicYear: ACADEMIC_YEAR, amount: grade >= 9 ? 55 : 40, frequency: "Monthly", required: "Yes", status: "Active" },
        { id: `FEE-${pad(i * 3 + 2)}`, name: "Examination Fee", level: l.name, academicYear: ACADEMIC_YEAR, amount: 10, frequency: "Termly", required: "Yes", status: "Active" },
        { id: `FEE-${pad(i * 3 + 3)}`, name: "Transport Fee", level: l.name, academicYear: ACADEMIC_YEAR, amount: 15, frequency: "Monthly", required: "No", status: "Active" },
    ];
});

const seedFeePayments = (students: Student[], structure: Rec[], classes: SchoolClass[]): Rec[] => {
    const rnd = random(909);
    const receipts: Rec[] = [];
    const dates = recentSchoolDays(40);
    students.filter(s => s.status === "Active").forEach(s => {
        const level = classes.find(c => c.id === s.classId)?.level;
        const tuition = Number(structure.find(f => f.level === level && f.name === "Tuition Fee")?.amount || 40);
        const roll = rnd();
        const months = roll < 0.62 ? BILLED_MONTHS : roll < 0.85 ? 2 + Math.floor(rnd() * 2) : Math.floor(rnd() * 2);
        for (let m = 0; m < months; m++) receipts.push({ id: "", studentId: s.id, feeType: "Tuition Fee", amount: tuition, date: dates[Math.floor(rnd() * dates.length)], method: ["Cash", "EVC Plus", "Bank Transfer"][Math.floor(rnd() * 3)], reference: `TXN${Math.floor(rnd() * 900000 + 100000)}`, status: "Paid" });
        if (months >= 2) receipts.push({ id: "", studentId: s.id, feeType: "Examination Fee", amount: 10, date: dates[Math.floor(rnd() * dates.length)], method: "Cash", reference: "", status: "Paid" });
    });
    return receipts.sort((a, b) => String(a.date).localeCompare(String(b.date))).map((r, i) => ({ ...r, id: `RCPT-${pad(i + 1, 4)}` })).reverse();
};

const seedExpenseCharges = (): Rec[] => [
    ["Electricity", "Utilities", 450], ["Water", "Utilities", 120], ["Internet", "Utilities", 150], ["Stationery", "Supplies", 300],
    ["Cleaning Supplies", "Supplies", 90], ["Building Maintenance", "Maintenance", 600], ["Fuel", "Transport", 380], ["Events & Ceremonies", "Activities", 250],
].map(([name, category, amount], i) => ({ id: `CHG-${pad(i + 1, 2)}`, name, category, defaultAmount: amount, description: `${name} costs`, status: "Active" }));

const seedExpenses = (charges: Rec[]): Rec[] => {
    const rnd = random(313);
    return recentSchoolDays(45).filter((_, i) => i % 2 === 0).map((date, i) => {
        const charge = charges[i % charges.length];
        return { id: `EXP-${pad(23 - i, 4)}`, title: `${charge.name} – ${new Date(date + "T00:00:00").toLocaleString("en-US", { month: "short" })}`, chargeId: charge.id, amount: Math.round(Number(charge.defaultAmount) * (0.8 + rnd() * 0.4)), date, reference: `INV-${4000 + i}`, description: "", status: i % 6 === 0 ? "Pending" : "Approved" };
    });
};

const seedExpensePayments = (expenses: Rec[]): Rec[] => expenses.filter(e => e.status === "Approved").map((e, i) => ({
    id: `EPY-${pad(i + 1, 4)}`, expenseId: e.id, payee: ["Benadir Electric", "Mogadishu Water", "Hormuud Telecom", "Office Plus", "City Cleaners", "BuildRight Ltd", "Total Fuel", "Events Co."][i % 8], amount: e.amount, date: e.date, method: i % 2 ? "Bank Transfer" : "EVC Plus", reference: `PAY-${7000 + i}`, status: "Paid",
}));

const seedPayroll = (teachers: Teacher[], staff: Rec[]): Rec[] => [...teachers.filter(t => t.status === "Active").map(t => ({ id: t.id, salary: 600 })), ...staff.map(s => ({ id: s.id, salary: Number(s.salary) }))]
    .flatMap((e, i) => ["2026-08", "2026-09"].map((period, p) => ({ id: `PAY-${period.replace("-", "")}-${pad(i + 1)}`, employeeId: e.id, period, basic: e.salary, allowances: 50, deductions: i % 4 === 0 ? 20 : 0, method: "Bank Transfer", status: p === 0 ? "Paid" : i % 3 === 0 ? "Pending" : "Paid" })));

const seedLeaves = (students: Student[], teachers: Teacher[]): Rec[] => [
    [students[3].id, "Sick Leave", "2026-09-21", "2026-09-22", "Fever", "Approved"], [teachers[2].id, "Annual Leave", "2026-10-05", "2026-10-09", "Family travel", "Pending"],
    [students[17].id, "Family Event", "2026-09-27", "2026-09-27", "Wedding", "Approved"], [teachers[7].id, "Sick Leave", "2026-09-24", "2026-09-24", "Medical appointment", "Approved"],
    [students[40].id, "Sick Leave", "2026-09-29", "2026-09-30", "Flu", "Pending"], [students[55].id, "Other", "2026-09-14", "2026-09-15", "Travel", "Rejected"],
].map(([applicantId, leaveType, startDate, endDate, reason, status], i) => ({ id: `LV-${pad(i + 1)}`, applicantId, leaveType, startDate, endDate, reason, status }));

const seedBooks = (): Rec[] => [
    ["Introduction to Biology", "Campbell", "Science", 12], ["Modern Mathematics", "Stewart", "Mathematics", 8], ["World History", "Spielvogel", "History", 3],
    ["English Grammar in Use", "Murphy", "Languages", 10], ["Computer Science Basics", "Brookshear", "Technology", 6], ["Qaamuuska Af-Soomaaliga", "Annie", "Languages", 5],
    ["Tafsiir Al-Jalalayn", "Al-Mahalli", "Islamic Studies", 7], ["Physics for Scientists", "Serway", "Science", 4],
].map(([title, author, category, copies], i) => ({ id: `BK-${pad(i + 1)}`, title, author, isbn: `978-0${pad(134093413 + i * 7919, 9)}`, category, publisher: "Pearson", copies, shelf: `S-${1 + (i % 4)}`, status: "Available" }));

const seedLibraryMembers = (students: Student[], teachers: Teacher[]): Rec[] => [...students.slice(0, 12).map(s => s.id), ...teachers.slice(0, 4).map(t => t.id)].map((personId, i) => ({
    id: `LM-${pad(i + 1)}`, personId, memberType: personId.startsWith("TCH") ? "Staff" : "Student", startDate: "2026-09-01", expiryDate: "2027-06-30", status: "Active",
}));

const seedBookIssues = (members: Rec[], books: Rec[]): Rec[] => members.slice(0, 8).map((m, i) => ({
    id: `ISS-${pad(i + 1)}`, bookId: books[i % books.length].id, memberId: m.id, issueDate: isoDate(2026, 9, 5 + i * 2), dueDate: isoDate(2026, 9, 19 + i * 2), returnDate: i < 3 ? isoDate(2026, 9, 15 + i) : "", status: i < 3 ? "Returned" : i === 3 ? "Overdue" : "Issued",
}));

const seedDrivers = (): Rec[] => [["Omar Dahir", "DL-45521"], ["Ahmed Farah", "DL-77120"], ["Yusuf Aden", "DL-30918"], ["Abdi Hirsi", "DL-66002"]].map(([name, license], i) => ({
    id: `DRV-${pad(i + 1)}`, name, phone: phone(i + 70), licenseNo: license, licenseExpiry: isoDate(2027 + (i % 2), 3 + i, 10), address: `${DISTRICTS[i]}, Mogadishu`, status: "Active",
}));

const seedVehicles = (): Rec[] => [["School Bus 01", "Toyota Coaster", 30], ["School Bus 02", "Toyota Coaster", 30], ["School Bus 03", "Mercedes Sprinter", 18], ["School Van 01", "Hyundai H1", 12]].map(([name, model, capacity], i) => ({
    id: `BUS-${pad(i + 1)}`, name, registration: `SL-${1200 + i * 37}`, model, capacity, driverId: `DRV-${pad(i + 1)}`, insuranceExpiry: isoDate(2027, 2 + i, 1), status: i === 2 ? "Maintenance" : "Active",
}));

const seedRoutes = (): Rec[] => [["Route A – North", "Karaan", 8], ["Route B – East", "Yaqshid", 6], ["Route C – South", "Hodan", 7], ["Route D – West", "Dharkenley", 5]].map(([name, start, stops], i) => ({
    id: `RT-${pad(i + 1)}`, name, vehicleId: `BUS-${pad(i + 1)}`, startPoint: start, endPoint: "School Campus", stops, monthlyFee: 15, status: "Active",
}));

const seedAnnouncements = (): Rec[] => [
    ["Term 1 Midterm timetable published", "Students", "High", "2026-09-25"], ["Parent–teacher meeting on Saturday", "Parents", "Normal", "2026-09-22"],
    ["Staff training: new grading system", "Staff", "Normal", "2026-09-18"], ["School closed for national holiday", "All", "High", "2026-09-10"],
].map(([title, audience, priority, publishDate], i) => ({ id: `ANN-${pad(i + 1)}`, title, audience, priority, publishDate, expiryDate: isoDate(2026, 10, 15), message: title, status: i === 3 ? "Expired" : "Published" }));

const seedEvents = (): Rec[] => [["Science Fair", "2026-10-14", "Main Hall"], ["Sports Day", "2026-11-02", "Sports Field"], ["Quran Competition", "2026-10-28", "Main Hall"], ["Graduation Rehearsal", "2026-09-12", "Main Hall"]].map(([title, date, venue], i) => ({
    id: `EVT-${pad(i + 1)}`, title, date, startTime: "09:00", endTime: "12:00", venue, audience: "All", description: "", status: i === 3 ? "Completed" : "Upcoming",
}));

const seedMessages = (): Rec[] => [["Fee reminder for September", "Parents", "SMS"], ["Exam preparation tips", "Students", "Email"], ["Staff meeting moved to 2 PM", "Staff", "SMS"]].map(([subject, recipients, channel], i) => ({
    id: `MSG-${pad(i + 1)}`, recipients, subject, message: subject, channel, scheduleDate: isoDate(2026, 9, 20 + i * 3), status: "Sent",
}));

/** Greedy, conflict-free weekly timetable: no teacher, room or class is double-booked. */
export const buildTimetable = (classes: SchoolClass[], teachers: Teacher[], subjects: Rec[] = seedSubjects()): Slot[] => {
    const slots: Slot[] = [];
    const busy = new Set<string>();
    const load: Record<string, number> = {};
    const names = subjects.filter(s => s.status !== "Inactive").map(s => String(s.name));
    const teachable = PERIODS.map((p, i) => ({ ...p, i })).filter(p => !p.isBreak);
    const quota = Object.fromEntries(subjects.map(s => [String(s.name), Number(s.periods) || 3]));
    classes.filter(c => c.status === "Active").forEach((cls, ci) => {
        const remaining = { ...quota };
        const subjectTeachers = (subject: string) => teachers.filter(t => t.subject === subject && t.status === "Active");
        DAYS.forEach((day, di) => teachable.forEach((period, pi) => {
            const order = [...names].sort((a, b) => remaining[b] - remaining[a] || ((names.indexOf(a) + ci + di + pi) % names.length) - ((names.indexOf(b) + ci + di + pi) % names.length));
            for (const subject of order) {
                if (remaining[subject] <= 0) continue;
                if (slots.filter(s => s.classId === cls.id && s.day === day && s.subject === subject).length >= 2) continue;
                const options = subjectTeachers(subject);
                // prefer a stable teacher per class, fall back to any free teacher of the subject
                const teacher = [options[ci % Math.max(1, options.length)], ...options].find(t => t && !busy.has(`${day}|${period.i}|t|${t.id}`) && (load[t.id] || 0) < t.maxPeriods);
                const room = SUBJECT_ROOMS[subject] || cls.room;
                if (!teacher || busy.has(`${day}|${period.i}|r|${room}`)) continue;
                busy.add(`${day}|${period.i}|t|${teacher.id}`);
                busy.add(`${day}|${period.i}|r|${room}`);
                load[teacher.id] = (load[teacher.id] || 0) + 1;
                remaining[subject]--;
                slots.push({ id: `${cls.id}-${day}-${period.i}`, classId: cls.id, day, period: period.i, subject, teacherId: teacher.id, room, type: "lesson" });
                break;
            }
        }));
    });
    return slots;
};

/* ------------------------------- Store core ------------------------------- */

export type Collections = {
    students: Student[]; teachers: Teacher[]; classes: SchoolClass[]; exams: Exam[]; results: Result[]; grades: GradeBand[]; timetable: Slot[];
    attendance: Attendance[]; staffAttendance: StaffAttendance[];
    academicYears: Rec[]; levels: Rec[]; subjects: Rec[]; shifts: Rec[]; departments: Rec[]; staff: Rec[]; parents: Rec[]; addresses: Rec[];
    enrollments: Rec[]; subjectClasses: Rec[]; examSchedules: Rec[]; examRegistrations: Rec[]; leaves: Rec[]; payroll: Rec[];
    feeStructure: Rec[]; feePayments: Rec[]; expenseCharges: Rec[]; expenses: Rec[]; expensePayments: Rec[];
    books: Rec[]; libraryMembers: Rec[]; bookIssues: Rec[]; drivers: Rec[]; vehicles: Rec[]; routes: Rec[];
    announcements: Rec[]; events: Rec[]; messages: Rec[];
};
export type CollectionKey = keyof Collections;

const STORAGE_PREFIX = "school-demo:v2:";
const seeds: { [K in CollectionKey]: () => Collections[K] } = {
    teachers: seedTeachers,
    classes: seedClasses,
    students: () => seedStudents(read("classes")),
    exams: seedExams,
    results: () => seedResults(read("students")),
    grades: seedGrades,
    timetable: () => buildTimetable(read("classes"), read("teachers"), read("subjects")),
    attendance: () => seedAttendance(read("students")),
    staffAttendance: () => seedStaffAttendance(read("teachers"), read("staff")),
    academicYears: seedAcademicYears,
    levels: seedLevels,
    subjects: seedSubjects,
    shifts: seedShifts,
    departments: seedDepartments,
    staff: seedStaff,
    parents: () => seedParents(read("students")),
    addresses: () => seedAddresses(read("students")),
    enrollments: () => seedEnrollments(read("students")),
    subjectClasses: () => seedSubjectClasses(read("timetable")),
    examSchedules: () => seedExamSchedules(read("classes"), read("teachers")),
    examRegistrations: () => seedRegistrations(read("students")),
    leaves: () => seedLeaves(read("students"), read("teachers")),
    payroll: () => seedPayroll(read("teachers"), read("staff")),
    feeStructure: () => seedFeeStructure(read("levels")),
    feePayments: () => seedFeePayments(read("students"), read("feeStructure"), read("classes")),
    expenseCharges: seedExpenseCharges,
    expenses: () => seedExpenses(read("expenseCharges")),
    expensePayments: () => seedExpensePayments(read("expenses")),
    books: seedBooks,
    libraryMembers: () => seedLibraryMembers(read("students"), read("teachers")),
    bookIssues: () => seedBookIssues(read("libraryMembers"), read("books")),
    drivers: seedDrivers,
    vehicles: seedVehicles,
    routes: seedRoutes,
    announcements: seedAnnouncements,
    events: seedEvents,
    messages: seedMessages,
};

const cache: Partial<Collections> = {};
const listeners = new Set<() => void>();
let version = 0;

function read<K extends CollectionKey>(key: K): Collections[K] {
    if (cache[key]) return cache[key] as Collections[K];
    let value: Collections[K] | undefined;
    try {
        const stored = localStorage.getItem(STORAGE_PREFIX + key);
        if (stored) value = JSON.parse(stored);
    } catch { /* storage unavailable: fall back to seed */ }
    cache[key] = value ?? seeds[key]();
    return cache[key] as Collections[K];
}

function write<K extends CollectionKey>(key: K, value: Collections[K]) {
    cache[key] = value;
    version++;
    try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value)); } catch { /* keep in memory only */ }
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Read-only view over every collection (lazily seeded). */
export const db: Collections = new Proxy({} as Collections, { get: (_, key) => read(key as CollectionKey) });

/** Re-renders on any store change; use the returned version as a memo dependency. */
export const useDb = () => ({ db, version: useSyncExternalStore(subscribe, () => version) });

export const resetDemoData = () => {
    (Object.keys(seeds) as CollectionKey[]).forEach(key => {
        delete cache[key];
        try { localStorage.removeItem(STORAGE_PREFIX + key); } catch { /* ignore */ }
    });
    version++;
    listeners.forEach(listener => listener());
};

type Row = { id: string };
export type CollectionApi<T extends Row> = {
    add: (item: T) => void;
    update: (item: T) => void;
    remove: (id: string) => void;
    removeMany: (ids: string[]) => void;
    /** Inserts new rows and replaces rows whose id already exists. Returns counts. */
    upsertMany: (items: T[]) => { created: number; updated: number };
    replaceAll: (items: T[]) => void;
};

export function collectionApi<K extends CollectionKey>(key: K): CollectionApi<Collections[K][number]> {
    type T = Collections[K][number];
    const current = () => read(key) as T[];
    const save = (items: T[]) => write(key, items as Collections[K]);
    return {
        add: item => save([item, ...current()]),
        update: item => save(current().map(row => row.id === item.id ? item : row)),
        remove: id => save(current().filter(row => row.id !== id)),
        removeMany: ids => { const set = new Set(ids); save(current().filter(row => !set.has(row.id))); },
        upsertMany: items => {
            const map = new Map(current().map(row => [row.id, row]));
            let created = 0, updated = 0;
            items.forEach(item => { if (map.has(item.id)) updated++; else created++; map.set(item.id, item); });
            save(Array.from(map.values()));
            return { created, updated };
        },
        replaceAll: items => save(items),
    };
}

export function useCollection<K extends CollectionKey>(key: K): [Collections[K], CollectionApi<Collections[K][number]>] {
    const data = useSyncExternalStore(subscribe, () => read(key));
    return [data, collectionApi(key)];
}

/** Active subject names from the Subjects module. */
export const useSubjects = () => {
    const [subjects] = useCollection("subjects");
    return subjects.filter(s => s.status !== "Inactive").map(s => String(s.name));
};

/* ------------------------------ Shared helpers ---------------------------- */

export const gradeFor = (percent: number, bands: GradeBand[]) => bands.find(b => percent >= b.min && percent <= b.max + 0.999) || bands[bands.length - 1];

export const nextId = (prefix: string, rows: Row[], size = 3) => {
    const max = rows.reduce((top, row) => {
        const match = row.id.match(/(\d+)$/);
        return row.id.startsWith(prefix) && match ? Math.max(top, Number(match[1])) : top;
    }, 0);
    return `${prefix}${pad(max + 1, size)}`;
};

export const formatDate = (value: string) => {
    if (!value) return "—";
    const date = new Date(value + (value.length === 10 ? "T00:00:00" : ""));
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();

export const todayIso = today;

/* --------------------------- Attendance & fee metrics --------------------------- */

type Index = { version: number; attendance: Map<string, Attendance[]>; paid: Map<string, number>; expected: Map<string, number> };
let index: Index | null = null;

const buildIndex = (): Index => {
    if (index && index.version === version) return index;
    const attendance = new Map<string, Attendance[]>();
    read("attendance").forEach(a => { const list = attendance.get(a.studentId) || []; list.push(a); attendance.set(a.studentId, list); });
    const paid = new Map<string, number>();
    read("feePayments").forEach(p => { if (p.status !== "Cancelled") paid.set(String(p.studentId), (paid.get(String(p.studentId)) || 0) + Number(p.amount || 0)); });
    const expected = new Map<string, number>();
    const classes = read("classes");
    const structure = read("feeStructure").filter(f => f.status !== "Inactive" && f.required === "Yes" && (!f.academicYear || f.academicYear === ACADEMIC_YEAR));
    classes.forEach(c => expected.set(c.level, structure.filter(f => f.level === c.level).reduce((sum, f) => sum + Number(f.amount) * (f.frequency === "Monthly" ? BILLED_MONTHS : 1), 0)));
    index = { version, attendance, paid, expected };
    return index;
};

/** Attendance and fee figures for a student, computed from the attendance and fee records. */
export const studentMetrics = (student: Student) => {
    const idx = buildIndex();
    const records = idx.attendance.get(student.id) || [];
    const present = records.filter(r => r.status === "Present" || r.status === "Late").length;
    const late = records.filter(r => r.status === "Late").length;
    const excused = records.filter(r => r.status === "Excused").length;
    const schoolDays = records.length;
    const level = read("classes").find(c => c.id === student.classId)?.level || "";
    const monthlyFee = Number(read("feeStructure").find(f => f.level === level && f.name === "Tuition Fee")?.amount || 0);
    const expected = student.status === "Active" ? idx.expected.get(level) || 0 : 0;
    const paid = idx.paid.get(student.id) || 0;
    return { schoolDays, present, absent: schoolDays - present - excused, late, excused, rate: schoolDays ? (present / schoolDays) * 100 : 100, monthlyFee, expected, paid, balance: Math.max(0, expected - paid) };
};
