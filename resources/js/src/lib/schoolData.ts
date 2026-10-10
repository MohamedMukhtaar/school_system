// School data layer used by every screen. Each collection is a table in the database, loaded through the
// Laravel API (lib/remoteCollections.ts); every add / change / delete is sent to the server. Nothing is kept in the browser.
// The implementation lives in lib/data/; this module re-exports it.
export type {
    Status, Student, Teacher, SchoolClass, Exam, Result, GradeBand, Slot, Attendance, StaffAttendance, Rec,
    Collections, CollectionKey, CollectionApi,
} from "./data/types";
export { ACADEMIC_YEAR, setCurrentAcademicYear, TERMS, BILLED_MONTHS, DAYS, PERIODS, SUBJECTS, SUBJECT_ROOMS, DISTRICTS } from "./data/constants";
export { recentSchoolDays, seedGrades, buildTimetable } from "./data/timetableBuilder";
export {
    registerRemote, isRemote, reloadCollection, touchData, db, useDb, setActor, SYSTEM_ACTOR,
    collectionApi, useCollection, useSubjects,
} from "./data/store";
export { gradeFor, nextId, formatDate, initials, todayIso } from "./data/format";
export { studentMetrics } from "./data/metrics";
export { clearBrowserCopies } from "./data/cleanup";
