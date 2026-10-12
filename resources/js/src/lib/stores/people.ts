/* Teachers and staff (one `staff` table, staff_type = teacher or other). */
import { cap, lower, RemoteRow, RemoteStore } from "../remote";
import { addresses } from "./lookups";
import { day, dbId, fullName, num, orNull, splitName, text, ui, who } from "./convert";

const STAFF_STATUS = (s: unknown) => (s === "active" ? "Active" : "Inactive");
const localPhone = (value: unknown) => text(value).replace(/^\+?252/, "");

export const teachers = new RemoteStore<RemoteRow>({
    resource: "staff",
    query: "staff_type=teacher&sort_direction=asc",
    toUi: r => ({
        id: text(r.staff_no) || String(r.id), apiId: r.id, name: fullName(r), gender: cap(r.gender), subject: text(r.main_subject),
        qualification: text(r.qualification), dob: day(r.dob), pob: text(r.pob), addressId: r.address_id ? String(r.address_id) : "", userId: String(r.user_id || ""), phone: localPhone(r.phone), email: text(r.email),
        joinDate: day(r.joining_date), salary: num(r.salary), maxPeriods: num(r.max_periods) || 28,
        status: STAFF_STATUS(r.status), photo: r.photo || undefined, statusReason: text(r.status_reason), statusDate: day(r.status_date), ...who(r),
    }),
    toApi: u => ({
        ...splitName(u.name), staff_type: "teacher", designation: "Teacher", gender: lower(u.gender) || "male", main_subject: orNull(u.subject),
        qualification: orNull(u.qualification), dob: orNull(u.dob), pob: orNull(u.pob), address_id: dbId(addresses, u.addressId), phone: orNull(u.phone), email: orNull(u.email),
        joining_date: orNull(u.joinDate), salary: num(u.salary), max_periods: num(u.maxPeriods) || 28,
        status: lower(u.status) || "active", photo: orNull(u.photo), status_reason: orNull(u.statusReason), status_date: orNull(u.statusDate),
    }),
});

const STAFF_TYPES: Record<string, string> = { driver: "driver", "security guard": "guard", guard: "guard", cleaner: "cleaner", accountant: "accountant", librarian: "librarian" };
export const staff = new RemoteStore<RemoteRow>({
    resource: "staff",
    query: "filter[staff_type][not]=teacher&sort_direction=asc",
    toUi: r => ({
        id: text(r.staff_no) || String(r.id), apiId: r.id, name: fullName(r), gender: cap(r.gender), designation: text(r.designation),
        salary: num(r.salary), dob: day(r.dob), pob: text(r.pob), addressId: r.address_id ? String(r.address_id) : "", userId: String(r.user_id || ""), phone: localPhone(r.phone), email: text(r.email), joinDate: day(r.joining_date),
        status: STAFF_STATUS(r.status), photo: r.photo || undefined, ...who(r),
    }),
    toApi: u => ({
        ...splitName(u.name), staff_type: STAFF_TYPES[lower(u.designation)] || "admin", gender: lower(u.gender) || "male",
        designation: orNull(u.designation), salary: num(u.salary), dob: orNull(u.dob), pob: orNull(u.pob), address_id: dbId(addresses, u.addressId), phone: orNull(u.phone), email: orNull(u.email),
        joining_date: orNull(u.joinDate),
        status: lower(u.status) || "active", photo: orNull(u.photo),
    }),
});

/** A teacher or a staff member (payroll, attendance, leave, invigilators). */
export const employeeUi = (id: unknown) => ui(teachers, id) || ui(staff, id);
export const employeeDb = (id: unknown) => dbId(teachers, id) ?? dbId(staff, id);
