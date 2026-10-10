/* --------------------------- Attendance & fee metrics --------------------------- */
import { getVersion, readCollection as read } from "./store";
import type { Attendance, Student } from "./types";

type Index = { version: number; attendance: Map<string, Attendance[]>; paid: Map<string, number>; expected: Map<string, number> };
let index: Index | null = null;

const buildIndex = (): Index => {
    const version = getVersion();
    if (index && index.version === version) return index;
    const attendance = new Map<string, Attendance[]>();
    read("attendance").forEach(a => {
        const list = attendance.get(a.studentId) || [];
        list.push(a);
        attendance.set(a.studentId, list);
    });
    const paid = new Map<string, number>();
    read("feePayments").forEach(p => {
        if (p.status !== "Cancelled") paid.set(String(p.studentId), (paid.get(String(p.studentId)) || 0) + Number(p.amount || 0));
    });
    // what each student owes comes from the charges actually posted to them (net of the discount stored on the charge)
    const expected = new Map<string, number>();
    read("studentCharges").forEach(c => {
        if (c.status === "Cancelled") return;
        const owed = Number(c.amount || 0) - Number(c.discount || 0) + Number(c.tax || 0);
        expected.set(String(c.studentId), (expected.get(String(c.studentId)) || 0) + owed);
    });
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
    const expected = idx.expected.get(student.id) || 0;
    const paid = idx.paid.get(student.id) || 0;
    return {
        schoolDays, present, absent: schoolDays - present - excused, late, excused,
        rate: schoolDays ? (present / schoolDays) * 100 : 100,
        monthlyFee, expected, paid, balance: Math.max(0, expected - paid),
    };
};
