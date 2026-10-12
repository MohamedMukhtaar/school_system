import { PERIODS, Rec, SchoolClass, Slot, Teacher } from "../../lib/schoolData";
import { TEACHABLE_PERIODS } from "../../lib/data/constants";

export type Mode = "class" | "teacher" | "master" | "workload";

/** The periods that can hold a lesson (breaks removed), with their index in PERIODS. */
export const teachable = TEACHABLE_PERIODS;

/** Resolves an imported period ("Period 1", "07:30 – 08:15" or "1") to its PERIODS index, or -1. */
export const periodIndex = (value: string) => {
    const v = value.trim().toLowerCase();
    const byLabel = PERIODS.findIndex(p => p.label.toLowerCase() === v || p.time.replace(/\s/g, "") === v.replace(/\s/g, ""));
    if (byLabel >= 0 && !PERIODS[byLabel].isBreak) return byLabel;
    const ordinal = Number(v.replace(/\D/g, ""));
    return ordinal >= 1 && ordinal <= teachable.length ? teachable[ordinal - 1].index : -1;
};

export const findConflicts = (slot: Slot, slots: Slot[], classes: SchoolClass[], teachers: Teacher[], teacherClasses: Rec[] = []) => {
    const same = slots.filter(s => s.id !== slot.id && s.day === slot.day && s.period === slot.period);
    const problems: string[] = [];
    const cls = (id: string) => classes.find(c => c.id === id)?.name || id;
    const clash = same.find(s => s.classId === slot.classId);
    if (clash) problems.push(`Class conflict: ${cls(slot.classId)} already has ${clash.subject} in this period.`);
    if (slot.teacherId) {
        const t = same.find(s => s.teacherId === slot.teacherId);
        if (t) problems.push(`Teacher conflict: ${teachers.find(x => x.id === slot.teacherId)?.name} is teaching ${cls(t.classId)} (${t.subject}).`);
    }
    if (slot.room) {
        const r = same.find(s => s.room === slot.room);
        if (r) problems.push(`Room conflict: ${slot.room} is used by ${cls(r.classId)} (${r.subject}).`);
    }
    const assignment = teacherClasses.find(item => item.status !== "Inactive"
        && item.academicYear === slot.academicYear && item.classId === slot.classId
        && item.subject === slot.subject && item.teacherId === slot.teacherId);
    if (assignment?.periods) {
        const used = slots.filter(s => s.id !== slot.id && s.status !== "Inactive"
            && s.academicYear === slot.academicYear && s.term === slot.term
            && s.classId === slot.classId && s.subject === slot.subject && s.teacherId === slot.teacherId).length;
        if (used >= Number(assignment.periods)) {
            problems.push(`Weekly allocation reached: this teacher is assigned ${assignment.periods} periods for ${cls(slot.classId)} · ${slot.subject}. Increase Weekly Periods in Teacher Classes first.`);
        }
    }
    return problems;
};

/** Soft warnings for the slot being edited: subject mismatch and weekly load above the teacher's limit. */
export const slotWarnings = (form: Slot | null, slots: Slot[], teacher: (id: string) => Teacher | undefined) => {
    const warnings: string[] = [];
    if (form?.teacherId) {
        const t = teacher(form.teacherId);
        const load = slots.filter(s => s.teacherId === form.teacherId && s.id !== form.id).length + 1;
        if (t && t.subject !== form.subject && form.type === "lesson") warnings.push(`${t.name}'s primary subject is ${t.subject}.`);
        if (t && load > t.maxPeriods) warnings.push(`${t.name} will have ${load} periods, above the weekly limit of ${t.maxPeriods}.`);
    }
    return warnings;
};
