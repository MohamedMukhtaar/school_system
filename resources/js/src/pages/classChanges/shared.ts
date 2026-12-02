/* Shared helpers of the Class Changes page (table transfers). */
import { classChanges, classes, enrollments, students } from "../../lib/remoteCollections";
import type { Rec, SchoolClass } from "../../lib/schoolData";

export type ClassChange = {
    id: string; type: string; studentId: string; studentName: string; fromClass: string; toClass: string;
    fromBranch: string; toBranch: string; fromYear: string; toYear: string; date: string; reason: string; status: string; by: string;
};

/** After a move: the students' classes, enrollments, class counts and the history come back from the server. */
export const reloadAfterMove = () => Promise.all([students.load(true), enrollments.load(true), classes.load(true), classChanges.load(true)]);

/** Database id of a class / student row (the screens use codes). */
export const dbIdOf = (row?: { apiId?: unknown; id: string }) => (row ? Number(row.apiId ?? row.id) : 0);

/** Active students enrolled in a class (its own academic year). */
export const classRoster = (classId: string, enrolled: Rec[], people: { id: string; name: string; status: string }[], academicYear?: string) => {
    const ids = new Set(enrolled.filter(e => e.classId === classId && (!academicYear || e.academicYear === academicYear) && e.status === "Active").map(e => String(e.studentId)));
    return people.filter(s => ids.has(s.id) && s.status === "Active").sort((a, b) => a.name.localeCompare(b.name));
};

export const classLabel = (c?: SchoolClass) => c?.name || "—";
