import { useSelector } from "react-redux";
import { ACADEMIC_YEAR, useDb } from "../../lib/schoolData";
import type { IRootState } from "../../store";

/** Current teacher and everything the teacher may see, derived from real assignments. */
export function useTeacherContext() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const { db, version } = useDb();
    const teacher = [...db.teachers, ...db.staff].find(person => String(person.userId || "") === String(user?.id || ""));
    const assignments = db.subjectClasses.filter(item => item.academicYear === ACADEMIC_YEAR
        && item.status !== "Inactive" && item.teacherId === teacher?.id);
    const classIds = new Set(assignments.map(item => String(item.classId)));
    const classes = db.classes.filter(item => classIds.has(item.id));
    const students = db.students.filter(item => classIds.has(item.classId) && item.status === "Active");
    const slots = db.timetable.filter(item => item.academicYear === ACADEMIC_YEAR && item.teacherId === teacher?.id && item.status !== "Inactive");
    return { user, db, version, teacher, assignments, classIds, classes, students, slots };
}
