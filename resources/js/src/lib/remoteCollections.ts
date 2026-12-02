/* Every database table the screens use, as RemoteStores (lib/remote.ts) loaded from /api/v1/school/{resource}.
   The stores live in lib/stores/ by area; this file wires them into the screens' collections (lib/schoolData.ts)
   and loads them after login. Screens keep their own ids (STU-2026-001, EMP-2026-0001, class code, EXM-…, INV-…);
   apiId is the database id. */
import { clearBrowserCopies, registerRemote, touchData } from "./schoolData";
import { loadSettings, RemoteStore } from "./remote";
import type { Store } from "./stores/convert";
import { academicYears, addresses, expenseCharges, grades, levels, parents, periods, rooms, shifts, stages, subjects, terms } from "./stores/lookups";
import { accounts, incomes, schemes, taxes, transfers } from "./stores/money";
import { staff, teachers } from "./stores/people";
import { classChanges, classes, classFormMasters, classLeaders, enrollments, students, subjectClasses, timetable } from "./stores/academics";
import { certificates, examAttendance, exams, examSchedules, examSeating, reportCards, results } from "./stores/exams";
import { attendance, leaves, staffAttendance } from "./stores/attendance";
import { awards, expensePayments, expenses, feePayments, feeStructure, payroll, studentCharges } from "./stores/finance";
import { notices } from "./stores/notices";

export * from "./stores/lookups";
export * from "./stores/money";
export * from "./stores/people";
export * from "./stores/academics";
export * from "./stores/exams";
export * from "./stores/attendance";
export * from "./stores/finance";
export * from "./stores/notices";

/* --------------------------------------------------------------- wiring */

registerRemote("academicYears", academicYears);
registerRemote("terms", terms);
registerRemote("levels", levels);
registerRemote("stages", stages);
registerRemote("subjects", subjects);
registerRemote("rooms", rooms);
registerRemote("shifts", shifts);
registerRemote("periods", periods);
registerRemote("parents", parents);
registerRemote("addresses", addresses);
registerRemote("expenseCharges", expenseCharges);
registerRemote("grades", grades);
registerRemote("teachers", teachers);
registerRemote("staff", staff);
registerRemote("classes", classes);
registerRemote("students", students);
registerRemote("enrollments", enrollments);
registerRemote("subjectClasses", subjectClasses);
registerRemote("classFormMasters", classFormMasters);
registerRemote("classLeaders", classLeaders);
registerRemote("timetable", timetable);
registerRemote("exams", exams);
registerRemote("examSchedules", examSchedules);
registerRemote("examAttendance", examAttendance);
registerRemote("certificates", certificates);
registerRemote("reportCards", reportCards);
registerRemote("results", results);
registerRemote("attendance", attendance);
registerRemote("staffAttendance", staffAttendance);
registerRemote("leaves", leaves);
registerRemote("payroll", payroll);
registerRemote("feeStructure", feeStructure);
registerRemote("studentCharges", studentCharges);
registerRemote("feePayments", feePayments);
registerRemote("expenses", expenses);
registerRemote("expensePayments", expensePayments);
registerRemote("accounts", accounts);
registerRemote("notices", notices);

// the browser no longer keeps its own copies of these tables
clearBrowserCopies();

// the ledger and the Pricing Engine read these; changes re-render the screens that use them
[transfers, incomes, schemes, taxes, awards].forEach(store => { store.onChange = touchData; });

/* --------------------------------------------------------------- loading */

/** Every database table the screens use. */
export const ALL_STORES: Store[] = [
    academicYears, terms, stages, levels, subjects, rooms, shifts, periods, parents, addresses, expenseCharges, grades, accounts, transfers, incomes, schemes, taxes,
    teachers, staff, classes, students, enrollments, subjectClasses, classFormMasters, classLeaders, timetable, exams, examSchedules, examAttendance, results, reportCards, certificates,
    attendance, staffAttendance, leaves, payroll, feeStructure, studentCharges, feePayments, expenses, expensePayments, awards, notices,
];
/** Large day-to-day tables: loaded in the background after the app has opened. */
export const HEAVY_STORES: Store[] = [timetable, examAttendance, results, reportCards, attendance, staffAttendance, payroll, studentCharges, feePayments, expensePayments, classChanges, examSeating];
/** Lists, lookups and people: loaded with one request before the first page shows. */
export const CORE_STORES: Store[] = ALL_STORES.filter(store => !HEAVY_STORES.includes(store));

/** Start-up load: the settings, then the core tables in ONE request (resolves when they are in). The large tables follow in a second request. */
export const loadAll = () => {
    loadSettings();
    return RemoteStore.loadMany(CORE_STORES).then(() => { void RemoteStore.loadMany(HEAVY_STORES); });
};
