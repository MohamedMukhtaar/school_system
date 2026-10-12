/* Lookup tables without foreign keys (except the branch): academic years, terms, levels, subjects, rooms, shifts,
   parents, addresses, expense categories and the grading system. */
import axiosInstance from "../../utils/axios";
import { cap, lower, RemoteRow, RemoteStore } from "../remote";
import { day, dbId, num, orNull, text, time, ui, who } from "./convert";
import { setCurrentAcademicYear, setPeriods } from "../data/constants";

/** The screens name an academic year "2026/27" (other records refer to it by that label). */
export const yearLabel = (start: string, end: string) => `${start.slice(0, 4)}/${end.slice(2, 4)}`;

export const academicYears = new RemoteStore<RemoteRow>({
    resource: "academic-years",
    query: "sort_direction=asc",
    toUi: r => ({
        id: yearLabel(day(r.start_date), day(r.end_date)), apiId: r.id, name: text(r.name), startDate: day(r.start_date), endDate: day(r.end_date),
        isCurrent: r.is_current ? "Yes" : "No", ...who(r),
    }),
    toApi: u => ({ name: u.name, start_date: u.startDate, end_date: u.endDate, is_current: u.isCurrent === "Yes" }),
});
// the screens' current year follows the year marked current in Academic Years
academicYears.subscribe(() => setCurrentAcademicYear(String(academicYears.rows.find(y => y.isCurrent === "Yes")?.id || "")));

/** Academic year label ("2026/27") from its database id. */
export const yearUi = (id: unknown) => ui(academicYears, id);

/** Terms of each academic year (table terms). */
export const terms = new RemoteStore<RemoteRow>({
    resource: "terms",
    query: "sort_direction=asc",
    deps: () => [academicYears],
    toUi: r => ({
        id: String(r.id), academicYear: yearUi(r.academic_year_id), name: text(r.name), startDate: day(r.start_date), endDate: day(r.end_date),
        isCurrent: r.is_current ? "Yes" : "No", ...who(r),
    }),
    toApi: u => ({ academic_year_id: dbId(academicYears, u.academicYear), name: u.name, start_date: u.startDate, end_date: u.endDate, is_current: u.isCurrent === "Yes" }),
});

export const stages = new RemoteStore<RemoteRow>({
    resource: "stages",
    query: "sort_by=order_no&sort_direction=asc",
    toUi: r => ({ id: String(r.id), name: text(r.name), code: text(r.code), order: num(r.order_no), status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, code: u.code || null, order_no: num(u.order), status: lower(u.status) || "active" }),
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
    toUi: r => ({
        id: String(r.id), name: text(r.name), code: text(r.code), category: r.category === "elective" ? "Elective" : "Core", type: cap(r.type) || "Theory",
        periods: num(r.weekly_periods), status: cap(r.status) || "Active", ...who(r),
    }),
    toApi: u => ({
        name: u.name, code: u.code || null, category: lower(u.category) === "elective" ? "elective" : "core", type: lower(u.type) || "theory",
        weekly_periods: num(u.periods) || 3, status: lower(u.status) || "active",
    }),
});

const ROOM_TYPES: Record<string, string> = { classroom: "Classroom", lab: "Laboratory", library: "Library", hall: "Hall" };
export const rooms = new RemoteStore<RemoteRow>({
    resource: "rooms",
    query: "sort_direction=asc",
    toUi: r => ({
        id: String(r.id), name: text(r.name), type: ROOM_TYPES[r.type] || "Classroom", capacity: num(r.capacity),
        status: r.status === "available" ? "Available" : cap(r.status), notes: text(r.notes), ...who(r),
    }),
    toApi: u => ({
        name: u.name, type: Object.keys(ROOM_TYPES).find(k => ROOM_TYPES[k] === u.type) || "classroom", capacity: num(u.capacity),
        status: u.status === "Maintenance" ? "maintenance" : u.status === "Inactive" ? "inactive" : "available", notes: orNull(u.notes),
    }),
});

export const shifts = new RemoteStore<RemoteRow>({
    resource: "shifts",
    query: "sort_direction=asc",
    toUi: r => ({ id: String(r.id), name: text(r.name), startTime: time(r.start_time), endTime: time(r.end_time), description: text(r.description), status: cap(r.status) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, start_time: u.startTime, end_time: u.endTime, description: u.description || null, status: lower(u.status) || "active" }),
});

export const periods = new RemoteStore<RemoteRow>({
    resource: "periods", query: "sort_by=period_no&sort_direction=asc",
    deps: () => [shifts],
    toUi: r => ({ id: String(r.id), shift: shifts.byApi(r.shift_id)?.name || "", name: text(r.name), number: num(r.period_no), startTime: time(r.start_time), endTime: time(r.end_time), type: cap(r.type), status: cap(r.status), ...who(r) }),
    toApi: u => ({ shift_id: dbIdByName(shifts, u.shift), name: u.name, period_no: num(u.number), start_time: u.startTime, end_time: u.endTime, type: lower(u.type) || "lesson", status: lower(u.status) || "active" }),
});
periods.subscribe(() => setPeriods(periods.rows.filter(row => row.status === "Active")));

export const parents = new RemoteStore<RemoteRow>({
    resource: "responsibles",
    toUi: r => ({ id: String(r.id), name: text(r.name), phone: text(r.phone1), altPhone: text(r.phone2), state: cap(r.state) || "Active", ...who(r) }),
    toApi: u => ({ name: u.name, phone1: u.phone, phone2: u.altPhone || null, state: lower(u.state) || "active" }),
});

export const addresses = new RemoteStore<RemoteRow>({
    resource: "addresses",
    toUi: r => ({
        id: String(r.id), district: text(r.district), village: text(r.village), area: text(r.area), line1: text(r.line1), line2: text(r.line2),
        city: text(r.city), region: text(r.region), country: text(r.country), postalCode: text(r.postal_code), ...who(r),
    }),
    toApi: u => ({
        district: u.district, village: u.village, area: u.area, line1: orNull(u.line1), line2: orNull(u.line2), city: orNull(u.city),
        region: orNull(u.region), country: orNull(u.country), postal_code: orNull(u.postalCode),
    }),
});

/** Table expense_categories (screen: Expense Categories). */
export const expenseCharges = new RemoteStore<RemoteRow>({
    resource: "expense-categories",
    toUi: r => ({
        id: String(r.id), name: text(r.name), category: text(r.category) || "Other", defaultAmount: num(r.default_amount), description: text(r.description),
        status: cap(r.status) || "Active", ...who(r),
    }),
    toApi: u => ({ name: u.name, category: u.category || null, default_amount: num(u.defaultAmount), description: u.description || null, status: lower(u.status) || "active" }),
});

/** Grading system (table grading_scales, scale "Standard"). */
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
