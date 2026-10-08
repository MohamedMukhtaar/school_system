/* Tables that are now read from and saved to the database (via the Laravel API) instead of the browser:
   - lookup tables without foreign keys: academic years, levels, subjects, rooms, shifts, parents, addresses, expense charges
   - settings: grading system, bank accounts, money transfers, other income, discounts & scholarships, tax
   Every screen keeps the row shape it used before; the specs below translate to and from the database columns. */
import axiosInstance from "../utils/axios";
import { clearBrowserCopies, PERIODS, registerRemote, touchData } from "./schoolData";
import { apiId, cap, editorName, Json, loadSettings, lower, onSettings, readSetting, RemoteRow, RemoteStore } from "./remote";

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const num = (value: unknown) => Number(value) || 0;
const time = (value: unknown) => text(value).slice(0, 5);
const day = (value: unknown) => text(value).slice(0, 10);
const who = (row: Json) => ({ updatedBy: editorName(row) || undefined });

/* --------------------------------------------------------------- lookups */

/** The screens name an academic year "2026/27" (other records refer to it by that label). */
export const yearLabel = (start: string, end: string) => `${start.slice(0, 4)}/${end.slice(2, 4)}`;

export const academicYears = new RemoteStore<RemoteRow>({
    resource: "academic-years",
    query: "sort_direction=asc",
    toUi: r => ({ id: yearLabel(day(r.start_date), day(r.end_date)), apiId: r.id, name: text(r.name), startDate: day(r.start_date), endDate: day(r.end_date), isCurrent: r.is_current ? "Yes" : "No", ...who(r) }),
    toApi: u => ({ name: u.name, start_date: u.startDate, end_date: u.endDate, is_current: u.isCurrent === "Yes" }),
});

export const terms = new RemoteStore<RemoteRow>({
    resource: "terms",
    query: "sort_direction=asc",
    deps: () => [academicYears],
    toUi: r => ({ id: String(r.id), academicYear: ui(academicYears, r.academic_year_id), name: text(r.name), startDate: day(r.start_date), endDate: day(r.end_date), isCurrent: r.is_current ? "Yes" : "No" }),
    toApi: u => ({ academic_year_id: dbId(academicYears, u.academicYear), name: u.name, start_date: u.startDate, end_date: u.endDate, is_current: u.isCurrent === "Yes" }),
});

export const levels = new RemoteStore<RemoteRow>({
    resource: "levels",
    query: "sort_direction=asc",
    toUi: r => ({ id: String(r.id), name: text(r.name), code: text(r.code), stage: text(r.stage), order: num(r.order_no), status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, code: u.code || null, stage: u.stage || null, order_no: num(u.order), status: lower(u.status) || "active" }),
});

export const subjects = new RemoteStore<RemoteRow>({
    resource: "subjects",
    query: "sort_direction=asc",
    toUi: r => ({ id: String(r.id), name: text(r.name), code: text(r.code), category: r.category === "elective" ? "Elective" : "Core", type: cap(r.type) || "Theory", creditHours: num(r.credit_hours), periods: num(r.weekly_periods), status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, code: u.code || null, category: lower(u.category) === "elective" ? "elective" : "core", type: lower(u.type) || "theory", credit_hours: num(u.creditHours), weekly_periods: num(u.periods) || 3, status: lower(u.status) || "active" }),
});

const ROOM_TYPES: Record<string, string> = { classroom: "Classroom", lab: "Laboratory", library: "Library", hall: "Hall" };
export const rooms = new RemoteStore<RemoteRow>({
    resource: "rooms",
    query: "sort_direction=asc",
    toUi: r => ({ id: String(r.id), name: text(r.name), type: ROOM_TYPES[r.type] || "Classroom", capacity: num(r.capacity), status: r.status === "available" ? "Available" : cap(r.status), notes: text(r.notes), ...who(r) }),
    toApi: u => ({ name: u.name, type: Object.keys(ROOM_TYPES).find(k => ROOM_TYPES[k] === u.type) || "classroom", capacity: num(u.capacity), status: u.status === "Maintenance" ? "maintenance" : u.status === "Inactive" ? "inactive" : "available", notes: orNull(u.notes) }),
});

export const shifts = new RemoteStore<RemoteRow>({
    resource: "shifts",
    query: "sort_direction=asc",
    toUi: r => ({ id: String(r.id), name: text(r.name), startTime: time(r.start_time), endTime: time(r.end_time), description: text(r.description), status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, start_time: u.startTime, end_time: u.endTime, description: u.description || null, status: lower(u.status) || "active" }),
});

export const parents = new RemoteStore<RemoteRow>({
    resource: "responsibles",
    toUi: r => ({ id: String(r.id), name: text(r.name), phone: text(r.phone1), altPhone: text(r.phone2), state: cap(r.state) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, phone1: u.phone, phone2: u.altPhone || null, state: lower(u.state) || "active" }),
});

export const addresses = new RemoteStore<RemoteRow>({
    resource: "addresses",
    toUi: r => ({ id: String(r.id), district: text(r.district), village: text(r.village), area: text(r.area), line1: text(r.line1), line2: text(r.line2), city: text(r.city), region: text(r.region), country: text(r.country), postalCode: text(r.postal_code), ...who(r) }),
    toApi: u => ({ district: u.district, village: u.village, area: u.area, line1: orNull(u.line1), line2: orNull(u.line2), city: orNull(u.city), region: orNull(u.region), country: orNull(u.country), postal_code: orNull(u.postalCode) }),
});

export const expenseCharges = new RemoteStore<RemoteRow>({
    resource: "expense-categories",
    toUi: r => ({ id: String(r.id), name: text(r.name), category: text(r.category) || "Other", defaultAmount: num(r.default_amount), description: text(r.description), status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, category: u.category || null, default_amount: num(u.defaultAmount), description: u.description || null, status: lower(u.status) || "active" }),
});

/* -------------------------------------------------------- grading system */

export const grades = new RemoteStore<RemoteRow>({
    resource: "grading-scales",
    query: "status=active&name=Standard&sort_by=min_percent&sort_direction=desc",
    toUi: r => ({ id: text(r.grade), apiId: r.id, min: num(r.min_percent), max: num(r.max_percent), point: num(r.points), remark: text(r.remarks) }),
    toApi: u => ({ grade: u.id, min_percent: u.min, max_percent: u.max, points: u.point, remarks: u.remark }),
});
/** The Grading screen saves the whole scale at once. */
(grades as RemoteStore<RemoteRow> & { replaceAllRows?: (rows: RemoteRow[]) => Promise<void> }).replaceAllRows = async rows => {
    const response = await axiosInstance.put("/school/grading-scales/replace", {
        name: "Standard",
        bands: rows.map(g => ({ grade: String(g.id).trim(), min_percent: num(g.min), max_percent: num(g.max), points: num(g.point), remarks: g.remark || null, is_pass: num(g.point) > 0 })),
    });
    grades.replace(response.data.data || []);
};

/* ---------------------------------------------------------- money accounts */

const PROVIDERS: Record<string, string> = { bank: "Bank", cash: "Cash", mobile: "Mobile Wallet" };
export const accounts = new RemoteStore<RemoteRow>({
    resource: "accounts",
    toUi: r => ({ id: String(r.id), number: text(r.account_no), kind: text(r.account_type), type: text(r.provider) || PROVIDERS[r.account_type] || "Cash", institution: text(r.institution) || text(r.account_name), opening: num(r.opening_balance), balance: num(r.current_balance), status: r.status === "active", createdAt: day(r.created_at), user: editorName(r) || "System" }),
    toApi: u => ({
        account_name: [u.institution, u.number].filter(Boolean).join(" – "), institution: u.institution, account_no: u.number || null, provider: u.type,
        account_type: u.type === "Bank" ? "bank" : u.type === "Cash" ? "cash" : "mobile", opening_balance: num(u.opening), status: u.status === false ? "inactive" : "active",
    }),
});

export const transfers = new RemoteStore<RemoteRow>({
    resource: "account-transfers",
    visible: t => t.status !== "reversed",
    toUi: r => ({ id: String(r.id), ref: text(r.reference_no), date: day(r.transfer_date), fromId: String(r.from_account_id), toId: String(r.to_account_id), amount: num(r.amount), note: text(r.remarks), status: text(r.status), user: editorName(r) || "System" }),
    toApi: u => ({ from_account_id: Number(u.fromId), to_account_id: Number(u.toId), amount: num(u.amount), transfer_date: u.date, remarks: u.note || null, status: u.status || "active", reversal_reason: u.reason || null }),
});

export const incomes = new RemoteStore<RemoteRow>({
    resource: "other-income",
    visible: i => i.status !== "cancelled",
    toUi: r => ({ id: String(r.id), ref: text(r.reference_no), date: day(r.income_date), accountId: String(r.account_id ?? ""), category: text(r.source), amount: num(r.amount), description: text(r.description), status: text(r.status), user: editorName(r) || "System" }),
    toApi: u => ({ account_id: u.accountId ? Number(u.accountId) : null, source: u.category, amount: num(u.amount), income_date: u.date, description: u.description || null, status: u.status || "active", cancel_reason: u.reason || null }),
});

/* ------------------------------------------------------------ pricing engine */

const snake = (label: unknown) => lower(label).replace(/\s+/g, "_");
const words = (value: unknown) => text(value).split("_").map(cap).join(" ");
export const schemes = new RemoteStore<RemoteRow>({
    resource: "discount-schemes",
    toUi: r => ({ id: String(r.id), name: text(r.name), type: words(r.type), mode: r.mode === "fixed" ? "Fixed" : "Percentage", value: num(r.value), appliesTo: Array.isArray(r.applies_to) ? r.applies_to.map(String) : [], status: cap(r.status) || "Active" }),
    toApi: u => ({ name: u.name, type: snake(u.type), mode: lower(u.mode) || "percentage", value: num(u.value), applies_to: u.appliesTo || [], status: lower(u.status) || "active" }),
});

export const taxes = new RemoteStore<RemoteRow>({
    resource: "tax-rules",
    toUi: r => ({ id: String(r.id), name: text(r.name), rate: num(r.rate), mode: r.mode === "inclusive" ? "Inclusive" : "Exclusive", appliesTo: Array.isArray(r.applies_to) ? r.applies_to.map(String) : [], status: cap(r.status) || "Active" }),
    toApi: u => ({ name: u.name, rate: num(u.rate), mode: lower(u.mode) || "exclusive", applies_to: u.appliesTo || [], status: lower(u.status) || "active" }),
});

/* ============================================================ linked tables (phase 3)
   Screens keep their own ids: a student is "STU-2026-001", a teacher "EMP-2026-0001", a class "G8A",
   an exam / charge / receipt / expense / payroll entry its reference number. apiId is the database id. */

type Store = RemoteStore<RemoteRow>;
/** Screen id of a row from its database id. */
const ui = (store: Store, id: unknown) => store.byApi(id)?.id ?? "";
/** Database id of a row from its screen id. */
const dbId = (store: Store, id: unknown): number | null => {
    if (id === undefined || id === null || id === "") return null;
    const row = store.rows.find(r => r.id === String(id));
    return row ? apiId(row) : null;
};
const dbIdByName = (store: Store, name: unknown): number | null => {
    if (!name) return null;
    const row = store.rows.find(r => String(r.name) === String(name));
    return row ? apiId(row) : null;
};
const fullName = (r: Json) => [r.first_name, r.last_name].filter(Boolean).join(" ");
const splitName = (name: unknown) => { const parts = text(name).trim().split(/\s+/); return { first_name: parts[0] || "", last_name: parts.slice(1).join(" ") }; };
const orNull = (value: unknown) => (value === "" || value === undefined ? null : value);
const today = () => new Date().toISOString().slice(0, 10);
const placeLabel = (a?: RemoteRow) => a ? [a.area, a.village, a.district].filter(Boolean).join(", ") : "";

/** Payment methods on the screens ↔ money accounts (cash, mobile wallet, bank). */
const METHOD_KIND: Record<string, string> = { Cash: "cash", "EVC Plus": "mobile", "Bank Transfer": "bank" };
const KIND_METHOD: Record<string, string> = { cash: "Cash", mobile: "EVC Plus", bank: "Bank Transfer", card: "Bank Transfer", cheque: "Bank Transfer" };
const accountFor = (method: unknown): number | null => {
    const active = accounts.rows.filter(a => a.status !== false);
    const match = active.find(a => a.kind === METHOD_KIND[text(method)]) || active[0];
    return match ? apiId(match) : null;
};

/* ---------------------------------------------------------- people */

const STAFF_STATUS = (s: unknown) => (s === "active" ? "Active" : "Inactive");
export const teachers = new RemoteStore<RemoteRow>({
    resource: "staff",
    query: "staff_type=teacher&sort_direction=asc",
    toUi: r => ({
        id: text(r.staff_no) || String(r.id), apiId: r.id, name: fullName(r), gender: cap(r.gender), subject: text(r.main_subject), department: text(r.department),
        qualification: text(r.qualification), dob: day(r.dob), addressId: r.address_id ? String(r.address_id) : "", phone: text(r.phone), email: text(r.email), joinDate: day(r.joining_date), salary: num(r.salary), maxPeriods: num(r.max_periods) || 28,
        status: STAFF_STATUS(r.status), photo: r.photo || undefined, statusReason: text(r.status_reason), statusDate: day(r.status_date), ...who(r),
    }),
    toApi: u => ({
        ...splitName(u.name), staff_type: "teacher", designation: "Teacher", gender: lower(u.gender) || "male", main_subject: orNull(u.subject), department: orNull(u.department),
        qualification: orNull(u.qualification), dob: orNull(u.dob), address_id: dbId(addresses, u.addressId), phone: orNull(u.phone), email: orNull(u.email), joining_date: orNull(u.joinDate), salary: num(u.salary), max_periods: num(u.maxPeriods) || 28,
        status: lower(u.status) || "active", photo: orNull(u.photo), status_reason: orNull(u.statusReason), status_date: orNull(u.statusDate),
    }),
});

const STAFF_TYPES: Record<string, string> = { driver: "driver", "security guard": "guard", guard: "guard", cleaner: "cleaner", accountant: "accountant", librarian: "librarian" };
export const staff = new RemoteStore<RemoteRow>({
    resource: "staff",
    query: "filter[staff_type][not]=teacher&sort_direction=asc",
    toUi: r => ({
        id: text(r.staff_no) || String(r.id), apiId: r.id, name: fullName(r), gender: cap(r.gender), department: text(r.department), designation: text(r.designation),
        salary: num(r.salary), dob: day(r.dob), addressId: r.address_id ? String(r.address_id) : "", phone: text(r.phone), email: text(r.email), joinDate: day(r.joining_date), status: STAFF_STATUS(r.status), photo: r.photo || undefined, ...who(r),
    }),
    toApi: u => ({
        ...splitName(u.name), staff_type: STAFF_TYPES[lower(u.designation)] || "admin", gender: lower(u.gender) || "male", department: orNull(u.department), designation: orNull(u.designation),
        salary: num(u.salary), dob: orNull(u.dob), address_id: dbId(addresses, u.addressId), phone: orNull(u.phone), email: orNull(u.email), joining_date: orNull(u.joinDate), status: lower(u.status) || "active", photo: orNull(u.photo),
    }),
});
/** A teacher or a staff member (payroll, attendance, leave, departments). */
const employeeUi = (id: unknown) => ui(teachers, id) || ui(staff, id);
const employeeDb = (id: unknown) => dbId(teachers, id) ?? dbId(staff, id);

export const departments = new RemoteStore<RemoteRow>({
    resource: "departments",
    query: "sort_direction=asc",
    deps: () => [teachers, staff],
    toUi: r => ({ id: String(r.id), name: text(r.name), type: cap(r.type), head: employeeUi(r.head_staff_id), location: text(r.location), status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, type: lower(u.type) || "academic", head_staff_id: employeeDb(u.head), location: orNull(u.location), status: lower(u.status) || "active" }),
});

/* --------------------------------------------------------- classes */

export const classes = new RemoteStore<RemoteRow>({
    resource: "classes",
    query: "sort_direction=asc",
    deps: () => [academicYears, levels, rooms, shifts, teachers, staff],
    toUi: r => ({
        id: text(r.code) || String(r.id), apiId: r.id, name: text(r.name), academicYear: yearUi(r.academic_year_id), level: levels.byApi(r.level_id)?.name || "", section: text(r.section),
          room: rooms.byApi(r.room_id)?.name || "", shift: shifts.byApi(r.shift_id)?.name || "", capacity: num(r.capacity), order: num(r.order_no), description: text(r.description), classTeacher: employeeUi((r.class_form_masters || []).find((f: Json) => f.role === "form_master")?.staff_id),
        status: r.status === "active" ? "Active" : "Inactive", ...who(r),
    }),
    toApi: u => ({
          code: u.id, name: u.name, level_id: dbIdByName(levels, u.level), section: orNull(u.section), room_id: dbIdByName(rooms, u.room), shift_id: dbIdByName(shifts, u.shift),
        capacity: num(u.capacity), order_no: num(u.order), description: orNull(u.description), status: lower(u.status) || "active", class_teacher_id: employeeDb(u.classTeacher),
    }),
});

const STUDENT_STATUS: Record<string, string> = { active: "Active", graduated: "Graduated" };
export const students = new RemoteStore<RemoteRow>({
    resource: "students",
    deps: () => [classes, parents, addresses],
    toUi: r => {
        const cls = classes.byApi(r.current_enrollment?.class_id), parent = parents.byApi(r.responsible_id);
        return {
            id: text(r.admission_no) || String(r.id), apiId: r.id, name: fullName(r), gender: cap(r.gender), pob: text(r.pob), parentId: r.responsible_id ? String(r.responsible_id) : "",
            addressId: r.address_id ? String(r.address_id) : "", level: cls?.level || "", classId: cls?.id || "", guardian: parent?.name || "", guardianPhone: parent?.phone || "",
            dob: day(r.dob), bloodGroup: text(r.blood_group), phone: text(r.phone), email: text(r.email), address: placeLabel(addresses.byApi(r.address_id)), motherName: text(r.mother_name), motherPhone: text(r.mother_phone), busFee: num(r.bus_fee), admissionDate: day(r.admission_date),
            status: STUDENT_STATUS[r.status] || "Inactive", photo: r.photo || undefined, statusReason: text(r.status_reason), statusDate: day(r.status_date), ...who(r),
        };
    },
    toApi: u => ({
        ...splitName(u.name), gender: lower(u.gender) || "male", dob: orNull(u.dob), pob: orNull(u.pob), phone: orNull(u.phone), email: orNull(u.email), photo: orNull(u.photo),
        responsible_id: dbId(parents, u.parentId), address_id: dbId(addresses, u.addressId), blood_group: orNull(u.bloodGroup), mother_name: orNull(u.motherName), mother_phone: orNull(u.motherPhone), bus_fee: num(u.busFee), admission_date: orNull(u.admissionDate), status: lower(u.status) || "active",
        status_reason: orNull(u.statusReason), status_date: orNull(u.statusDate), class_id: dbId(classes, u.classId),
    }),
});

const yearUi = (id: unknown) => ui(academicYears, id);
export const enrollments = new RemoteStore<RemoteRow>({
    resource: "student-enrollments",
    deps: () => [academicYears, students, classes],
    bulk: true,
    toUi: r => ({ id: String(r.id), academicYear: yearUi(r.academic_year_id), studentId: ui(students, r.student_id), classId: ui(classes, r.class_id), rollNo: num(r.roll_no) || "", status: cap(r.status), ...who(r) }),
    toApi: u => ({ academic_year_id: dbId(academicYears, u.academicYear), student_id: dbId(students, u.studentId), class_id: dbId(classes, u.classId), roll_no: orNull(u.rollNo), status: lower(u.status) || "active" }),
});

export const subjectClasses = new RemoteStore<RemoteRow>({
    resource: "teacher-classes",
    deps: () => [academicYears, classes, subjects, teachers, staff],
    toUi: r => ({ id: String(r.id), academicYear: yearUi(r.academic_year_id), classId: ui(classes, r.class_id), subject: subjects.byApi(r.subject_id)?.name || "", teacherId: employeeUi(r.staff_id), periods: num(r.weekly_periods), status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ academic_year_id: dbId(academicYears, u.academicYear), class_id: dbId(classes, u.classId), subject_id: dbIdByName(subjects, u.subject), staff_id: employeeDb(u.teacherId), weekly_periods: num(u.periods) || 4, status: lower(u.status) || "active" }),
});

const timeOf = (period: number, end: boolean) => { const range = text(PERIODS[period]?.time).split(/\s*[–-]\s*/); return (end ? range[1] : range[0]) || (end ? "08:15" : "07:30"); };
export const timetable = new RemoteStore<RemoteRow>({
    resource: "timetable",
    deps: () => [academicYears, terms, classes, subjects, teachers, staff, rooms],
    bulk: true,
    toUi: r => ({ id: String(r.id), academicYear: ui(academicYears, r.academic_year_id), term: ui(terms, r.term_id), classId: ui(classes, r.class_id), day: cap(r.day_of_week), period: num(r.period_no) - 1, subject: subjects.byApi(r.subject_id)?.name || "", teacherId: employeeUi(r.staff_id), room: rooms.byApi(r.room_id)?.name || "", startTime: time(r.start_time), endTime: time(r.end_time), status: r.status === "inactive" ? "Inactive" : "Active", notes: text(r.notes), type: "lesson" }),
    toApi: u => {
        const period = num(u.period), subjectId = dbIdByName(subjects, u.subject);
        const schoolClass = classes.rows.find(c => c.id === u.classId);
        return { academic_year_id: dbId(academicYears, u.academicYear || schoolClass?.academicYear), term_id: dbId(terms, u.term), class_id: dbId(classes, u.classId), subject_id: subjectId, staff_id: employeeDb(u.teacherId), room_id: dbIdByName(rooms, u.room),
            day_of_week: lower(u.day), period_no: period + 1, start_time: u.startTime || timeOf(period, false), end_time: u.endTime || timeOf(period, true), status: lower(u.status) || "active", notes: orNull(u.notes) };
    },
});
(timetable as Store & { replaceAllRows?: (rows: RemoteRow[]) => Promise<void> }).replaceAllRows = async rows => { await timetable.saveMany(rows.map(({ id: _id, apiId: _api, ...rest }) => ({ ...rest, id: "" })), true); };

/* ----------------------------------------------------------- exams */

export const exams = new RemoteStore<RemoteRow>({
    resource: "exams",
    deps: () => [academicYears, terms],
    toUi: r => ({
        id: String(r.id), apiId: r.id, name: text(r.name), academicYear: yearUi(r.academic_year_id), term: ui(terms, r.term_id), type: cap(r.type) || "Midterm", startDate: day(r.start_date), endDate: day(r.end_date),
        maxMarks: num(r.exam_settings?.[0]?.max_mark) || 100, passMarks: num(r.exam_settings?.[0]?.pass_mark ?? 50), weight: num(r.exam_settings?.[0]?.weight_percent) || 100, description: text(r.description), status: cap(r.status) || "Scheduled", ...who(r),
    }),
    toApi: u => ({
        name: u.name, academic_year_id: dbId(academicYears, u.academicYear), term_id: dbId(terms, u.term), type: lower(u.type) || "midterm", start_date: u.startDate || today(), end_date: u.endDate || u.startDate || today(),
        status: lower(u.status) || "scheduled", description: orNull(u.description), max_marks: num(u.maxMarks) || 100, pass_marks: num(u.passMarks), weight_percent: num(u.weight) || 100,
    }),
});

export const examSchedules = new RemoteStore<RemoteRow>({
    resource: "exam-schedules",
    deps: () => [exams, classes, subjects, rooms, teachers, staff],
    toUi: r => ({ id: String(r.id), examId: ui(exams, r.exam_id), classId: ui(classes, r.class_id), subject: subjects.byApi(r.subject_id)?.name || "", date: day(r.exam_date), startTime: time(r.start_time), endTime: time(r.end_time), room: rooms.byApi(r.room_id)?.name || "", invigilatorId: employeeUi((r.exam_invigilators || []).find((i: Json) => i.role === "main")?.staff_id), assistantInvigilatorId: employeeUi((r.exam_invigilators || []).find((i: Json) => i.role === "assistant")?.staff_id), status: cap(r.status) || "Scheduled", notes: text(r.notes), ...who(r) }),
    toApi: u => ({ exam_id: dbId(exams, u.examId), class_id: dbId(classes, u.classId), subject_id: dbIdByName(subjects, u.subject), exam_date: u.date, start_time: u.startTime, end_time: u.endTime, room_id: dbIdByName(rooms, u.room), invigilator_id: employeeDb(u.invigilatorId), assistant_invigilator_id: employeeDb(u.assistantInvigilatorId), status: lower(u.status) || "scheduled", notes: orNull(u.notes) }),
});

export const certificates = new RemoteStore<RemoteRow>({
    resource: "certificates",
    deps: () => [students, academicYears, classes],
    toUi: r => ({ id: text(r.certificate_no) || String(r.id), apiId: r.id, studentId: ui(students, r.student_id), type: cap(r.type), title: text(r.title), academicYear: yearUi(r.academic_year_id), classId: ui(classes, r.class_id), issueDate: day(r.issue_date), gpa: num(r.gpa), division: text(r.division), remarks: text(r.remarks), status: cap(r.status), ...who(r) }),
    toApi: u => ({ student_id: dbId(students, u.studentId), type: lower(u.type), title: u.title, academic_year_id: dbId(academicYears, u.academicYear), class_id: dbId(classes, u.classId), issue_date: u.issueDate, gpa: u.gpa === "" ? null : num(u.gpa), division: orNull(u.division), remarks: orNull(u.remarks), status: lower(u.status) || "issued" }),
});

export const results = new RemoteStore<RemoteRow>({
    resource: "results",
    deps: () => [exams, students, subjects, classes],
    bulk: true,
    toUi: r => ({ id: String(r.id), examId: ui(exams, r.exam_id), studentId: ui(students, r.student_id), subject: subjects.byApi(r.subject_id)?.name || "", marks: num(r.marks_obtained) }),
    toApi: u => {
        const exam = exams.rows.find(e => e.id === u.examId), student = students.rows.find(s => s.id === u.studentId);
        return { exam_id: exam ? apiId(exam) : null, student_id: student ? apiId(student) : null, subject_id: dbIdByName(subjects, u.subject), marks_obtained: num(u.marks), max_marks: num(exam?.maxMarks) || 100, class_id: dbId(classes, student?.classId) };
    },
});

export const examAttendance = new RemoteStore<RemoteRow>({
    resource: "exam-attendance",
    deps: () => [examSchedules, students],
    bulk: true,
    toUi: r => ({ id: String(r.id), scheduleId: ui(examSchedules, r.exam_schedule_id), studentId: ui(students, r.student_id), status: cap(r.status), remark: text(r.remarks) }),
    toApi: u => ({ exam_schedule_id: dbId(examSchedules, u.scheduleId), student_id: dbId(students, u.studentId), status: lower(u.status) || "present", remarks: orNull(u.remark) }),
});

/* ------------------------------------------------------ attendance */

export const attendance = new RemoteStore<RemoteRow>({
    resource: "student-attendance",
    deps: () => [students, classes],
    bulk: true,
    toUi: r => ({ id: String(r.id), date: day(r.attendance_date), studentId: ui(students, r.student_id), classId: ui(classes, r.class_id), status: cap(r.status), remark: text(r.remarks) }),
    toApi: u => ({ student_id: dbId(students, u.studentId), class_id: dbId(classes, u.classId), attendance_date: u.date, period_no: 0, status: lower(u.status) || "present", remarks: orNull(u.remark) }),
});

const STAFF_PRESENCE: Record<string, string> = { present: "Present", absent: "Absent", late: "Late", leave: "On Leave", half_day: "Present" };
export const staffAttendance = new RemoteStore<RemoteRow>({
    resource: "staff-attendance",
    deps: () => [teachers, staff],
    bulk: true,
    toUi: r => ({ id: String(r.id), date: day(r.attendance_date), employeeId: employeeUi(r.staff_id), checkIn: time(r.check_in), checkOut: time(r.check_out), status: STAFF_PRESENCE[r.status] || "Present" }),
    toApi: u => ({ staff_id: employeeDb(u.employeeId), attendance_date: u.date, check_in: orNull(u.checkIn), check_out: orNull(u.checkOut), status: u.status === "On Leave" ? "leave" : lower(u.status) || "present" }),
});

const LEAVE_TYPES: Record<string, string> = { sick: "Sick Leave", annual: "Annual Leave", family: "Family Event", maternity: "Maternity Leave", unpaid: "Other", other: "Other" };
export const leaves = new RemoteStore<RemoteRow>({
    resource: "staff-leaves",
    deps: () => [students, teachers, staff],
    toUi: r => ({ id: String(r.id), applicantId: r.student_id ? ui(students, r.student_id) : employeeUi(r.staff_id), leaveType: LEAVE_TYPES[r.leave_type] || "Other", startDate: day(r.start_date), endDate: day(r.end_date), reason: text(r.reason), status: cap(r.status), ...who(r) }),
    toApi: u => {
        const studentId = dbId(students, u.applicantId);
        return { student_id: studentId, staff_id: studentId ? null : employeeDb(u.applicantId), leave_type: Object.keys(LEAVE_TYPES).find(k => LEAVE_TYPES[k] === u.leaveType) || "other", start_date: u.startDate, end_date: u.endDate, reason: orNull(u.reason), status: lower(u.status) || "pending" };
    },
});

/* ------------------------------------------------------------ money */

export const payroll = new RemoteStore<RemoteRow>({
    resource: "payroll",
    deps: () => [teachers, staff, accounts],
    toUi: r => ({
        id: text(r.payroll_no) || String(r.id), apiId: r.id, employeeId: employeeUi(r.staff_id), period: `${r.year}-${String(r.month).padStart(2, "0")}`, basic: num(r.basic_salary),
        allowances: num(r.allowances), deductions: num(r.deductions), method: text(r.payment_method) || "Bank Transfer", status: r.status === "paid" ? "Paid" : "Pending", ...who(r),
    }),
    toApi: (u, creating) => {
        const [year, month] = text(u.period).split("-").map(Number), paid = u.status === "Paid";
        return { staff_id: employeeDb(u.employeeId), year, month, basic_salary: num(u.basic), allowances: num(u.allowances), deductions: num(u.deductions), payment_method: orNull(u.method),
            status: paid ? "paid" : "pending", account_id: paid ? accountFor(u.method) : null, payment_date: paid ? (creating ? today() : u.paidOn || today()) : null };
    },
});

export const feeStructure = new RemoteStore<RemoteRow>({
    resource: "fee-structures",
    deps: () => [levels, academicYears],
    toUi: r => ({ id: String(r.id), name: text(r.fee_type?.name), level: levels.byApi(r.level_id)?.name || "", academicYear: yearUi(r.academic_year_id), amount: num(r.amount), frequency: text(r.frequency) || "Monthly", required: r.is_required ? "Yes" : "No", status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ fee_name: u.name, level_id: dbIdByName(levels, u.level), academic_year_id: dbId(academicYears, u.academicYear), amount: num(u.amount), frequency: u.frequency || "Monthly", is_required: u.required !== "No", status: lower(u.status) || "active" }),
});

export const studentCharges = new RemoteStore<RemoteRow>({
    resource: "charges",
    deps: () => [students, academicYears],
    bulk: true,
    toUi: r => {
        const student = students.byApi(r.student_id);
        return {
            id: text(r.charge_no) || String(r.id), apiId: r.id, studentId: student?.id || "", feeName: text(r.fee_type?.name), level: student?.level || "", academicYear: yearUi(r.academic_year_id),
            amount: num(r.amount), discount: num(r.discount), discountNote: text(r.discount_note), tax: num(r.tax), period: text(r.period), date: day(r.issue_date), note: text(r.notes),
            status: r.status === "cancelled" ? "Cancelled" : "Active", paid: num(r.paid_amount), balance: num(r.balance), cancelReason: text(r.cancel_reason), ...who(r),
        };
    },
    toApi: (u, creating) => creating
        ? { student_id: dbId(students, u.studentId), fee_name: u.feeName, academic_year_id: dbId(academicYears, u.academicYear), period: orNull(u.period), amount: num(u.amount), discount: num(u.discount), discount_note: orNull(u.discountNote), tax: num(u.tax), issue_date: u.date || today(), notes: orNull(u.note) }
        : { notes: orNull(u.note), ...(u.status === "Cancelled" ? { status: "cancelled", cancel_reason: orNull(u.cancelReason) } : {}) },
});

export const feePayments = new RemoteStore<RemoteRow>({
    resource: "receipts",
    deps: () => [students, accounts],
    toUi: r => ({
        id: text(r.receipt_no) || String(r.id), apiId: r.id, studentId: ui(students, r.student_id), feeType: text(r.charge?.fee_type?.name), amount: num(r.amount_paid), date: day(r.payment_date),
        method: KIND_METHOD[r.method] || "Cash", reference: text(r.transaction_id), status: r.status === "cancelled" ? "Cancelled" : "Paid", chargeNo: text(r.charge?.charge_no), ...who(r),
    }),
    toApi: u => ({ payment_date: u.date, method: METHOD_KIND[text(u.method)] || "cash", transaction_id: orNull(u.reference), status: u.status === "Cancelled" ? "cancelled" : "active", cancel_reason: orNull(u.cancelReason) }),
    // the server spreads the amount over the student's open charges for that fee (one receipt per charge)
    create: async u => (await axiosInstance.post("/school/payments", {
        student_id: dbId(students, u.studentId), fee_name: u.feeType, amount: num(u.amount), payment_date: u.date || today(), method: METHOD_KIND[text(u.method)] || "cash",
        account_id: accountFor(u.method), transaction_id: orNull(u.reference),
    })).data.data,
});

export const expenses = new RemoteStore<RemoteRow>({
    resource: "expenses",
    deps: () => [expenseCharges],
    toUi: r => ({ id: text(r.expense_no) || String(r.id), apiId: r.id, title: text(r.title), chargeId: r.expense_category_id ? String(r.expense_category_id) : "", amount: num(r.amount), date: day(r.expense_date), reference: text(r.reference_no), description: text(r.description), status: cap(r.status) || "Approved", ...who(r) }),
    toApi: u => ({ title: u.title, expense_category_id: dbId(expenseCharges, u.chargeId), amount: num(u.amount), expense_date: u.date, reference_no: orNull(u.reference), description: orNull(u.description), status: lower(u.status) || "approved" }),
});

export const expensePayments = new RemoteStore<RemoteRow>({
    resource: "expense-payments",
    deps: () => [expenses, accounts],
    toUi: r => ({ id: text(r.payment_no) || String(r.id), apiId: r.id, expenseId: ui(expenses, r.expense_id), payee: text(r.payee), amount: num(r.amount), date: day(r.payment_date), method: text(r.method) || "Cash", reference: text(r.reference_no), status: r.status === "pending" ? "Pending" : "Paid", ...who(r) }),
    toApi: u => ({ expense_id: dbId(expenses, u.expenseId), payee: u.payee, amount: num(u.amount), payment_date: u.date, method: orNull(u.method), account_id: accountFor(u.method), reference_no: orNull(u.reference), status: u.status === "Pending" ? "pending" : "paid" }),
});

/* ---------------------------------------------- student discounts */

export const awards = new RemoteStore<RemoteRow>({
    resource: "student-discounts",
    deps: () => [students, schemes, teachers, staff],
    toUi: r => ({
        id: String(r.id), studentId: ui(students, r.student_id), schemeId: String(r.discount_scheme_id), type: schemes.byApi(r.discount_scheme_id)?.type || "", mode: r.mode === "fixed" ? "Fixed" : "Percentage",
        value: num(r.value), appliesTo: Array.isArray(r.applies_to) ? r.applies_to.map(String) : [], startDate: day(r.start_date), endDate: day(r.end_date), linkedStaffId: employeeUi(r.linked_staff_id),
        note: text(r.note), status: r.status === "ended" ? "Ended" : "Active", assignedBy: text(r.assigned_by_user?.name) || "System", assignedAt: text(r.created_at), endedBy: text(r.ended_by_user?.name) || undefined, endedAt: text(r.ended_at) || undefined,
    }),
    toApi: u => ({
        student_id: dbId(students, u.studentId), discount_scheme_id: Number(u.schemeId), mode: lower(u.mode) || "percentage", value: num(u.value), applies_to: u.appliesTo || [], start_date: u.startDate,
        end_date: orNull(u.endDate), linked_staff_id: employeeDb(u.linkedStaffId), note: orNull(u.note), status: u.status === "Ended" ? "ended" : "active",
    }),
});

/* --------------------------------------------------------------- wiring */

registerRemote("academicYears", academicYears);
registerRemote("terms", terms);
registerRemote("levels", levels);
registerRemote("subjects", subjects);
registerRemote("rooms", rooms);
registerRemote("shifts", shifts);
registerRemote("parents", parents);
registerRemote("addresses", addresses);
registerRemote("expenseCharges", expenseCharges);
registerRemote("grades", grades);
registerRemote("teachers", teachers);
registerRemote("staff", staff);
registerRemote("departments", departments);
registerRemote("classes", classes);
registerRemote("students", students);
registerRemote("enrollments", enrollments);
registerRemote("subjectClasses", subjectClasses);
registerRemote("timetable", timetable);
registerRemote("exams", exams);
registerRemote("examSchedules", examSchedules);
registerRemote("certificates", certificates);
registerRemote("results", results);
registerRemote("examAttendance", examAttendance);
registerRemote("attendance", attendance);
registerRemote("staffAttendance", staffAttendance);
registerRemote("leaves", leaves);
registerRemote("payroll", payroll);
registerRemote("feeStructure", feeStructure);
registerRemote("studentCharges", studentCharges);
registerRemote("feePayments", feePayments);
registerRemote("expenses", expenses);
registerRemote("expensePayments", expensePayments);

// the browser no longer keeps its own copies of these tables
clearBrowserCopies();

// the ledger and the Pricing Engine read these; changes re-render the screens that use them
[accounts, transfers, incomes, schemes, taxes, awards].forEach(store => { store.onChange = touchData; });


/** Every database table the screens use. */
export const ALL_STORES: Store[] = [
    academicYears, terms, levels, subjects, rooms, shifts, parents, addresses, expenseCharges, grades, accounts, transfers, incomes, schemes, taxes,
    teachers, staff, departments, classes, students, enrollments, subjectClasses, timetable, exams, examSchedules, certificates, results,
    attendance, examAttendance, staffAttendance, leaves, payroll, feeStructure, studentCharges, feePayments, expenses, expensePayments, awards,
];
/** Large day-to-day tables: loaded in the background after the app has opened. */
export const HEAVY_STORES: Store[] = [timetable, results, attendance, examAttendance, staffAttendance, payroll, studentCharges, feePayments, expensePayments];
/** Lists, lookups and people: loaded with one request before the first page shows. */
export const CORE_STORES: Store[] = ALL_STORES.filter(store => !HEAVY_STORES.includes(store));

/** Start-up load: the settings, then the core tables in ONE request (resolves when they are in). The large tables follow in a second request. */
export const loadAll = () => {
    loadSettings();
    return RemoteStore.loadMany(CORE_STORES).then(() => { void RemoteStore.loadMany(HEAVY_STORES); });
};
