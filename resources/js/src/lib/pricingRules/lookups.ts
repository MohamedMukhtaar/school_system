/* ---------------------------------------------------------------- lookups */
import { ACADEMIC_YEAR } from "../data/constants";
import { db as schoolDb } from "../data/store";

export const studentOf = (id: string) => schoolDb.students.find(s => s.id === id);

export const levelOf = (studentId: string) => {
    const s = studentOf(studentId);
    return schoolDb.classes.find(c => c.id === s?.classId)?.level || "";
};

export const feeItemsFor = (studentId: string) => {
    const level = levelOf(studentId);
    const items = schoolDb.feeStructure.filter(f => f.level === level && f.status !== "Inactive");
    const current = items.filter(f => f.academicYear === ACADEMIC_YEAR);
    return (current.length ? current : items).map(f => ({ name: String(f.name), amount: Number(f.amount) || 0, frequency: String(f.frequency || "") }));
};

export const feeNames = () => [...new Set(schoolDb.feeStructure.map(f => String(f.name)))];

const normalPhone = (value: unknown) => String(value || "").replace(/\D/g, "").slice(-9);

/** Siblings share the same parent record (older data without a parent falls back to the guardian phone). */
export const siblingsOf = (studentId: string) => {
    const s = studentOf(studentId);
    if (!s) return [];
    if (s.parentId) return schoolDb.students.filter(o => o.id !== s.id && o.status === "Active" && o.parentId === s.parentId);
    const phone = normalPhone(s.phone);
    return phone ? schoolDb.students.filter(o => o.id !== s.id && o.status === "Active" && normalPhone(o.phone) === phone) : [];
};

export const employees = () => [
    ...schoolDb.teachers.filter(t => t.status === "Active").map(t => ({ id: t.id, name: t.name, role: `Teacher · ${t.subject}` })),
    ...schoolDb.staff.filter(s => s.status !== "Inactive").map(s => ({ id: String(s.id), name: String(s.name), role: String(s.designation || "Staff") })),
];
