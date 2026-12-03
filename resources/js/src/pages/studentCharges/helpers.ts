import { Rec, useDb } from "../../lib/schoolData";

export type Db = ReturnType<typeof useDb>["db"];

export type Target = "all" | "level" | "class" | "student";
export const TARGETS: { id: Target; label: string }[] = [
    { id: "all", label: "All Students" },
    { id: "level", label: "A Level" },
    { id: "class", label: "A Class" },
    { id: "student", label: "One Student" },
];

export const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const round = (n: number) => Math.round(n * 100) / 100;
export const today = () => new Date().toISOString().slice(0, 10);
export const net = (c: Rec) => Number(c.amount) - Number(c.discount || 0) + Number(c.tax || 0);

export type ChargeForm = {
    target: Target;
    level: string;
    classId: string;
    studentId: string;
    fee: string;
    month: string;
    term: string;
    date: string;
    note: string;
};

export const initialChargeForm = (): ChargeForm => ({
    target: "all",
    level: "",
    classId: "",
    studentId: "",
    fee: "",
    month: today().slice(0, 7),
    term: "",
    date: today(),
    note: "",
});

export type ChargeFilters = { fee: string; level: string; classId: string; status: string; year: string; from: string; to: string };

export const initialChargeFilters = (): ChargeFilters => ({
    fee: "",
    level: "",
    classId: "",
    status: "Outstanding",
    year: String(new Date().getFullYear()),
    from: "",
    to: "",
});

/** Lookups over the current db shared by the page, the plan and the modals. */
export const chargeLookups = (db: Db) => {
    const studentClass = (studentId: string) => db.classes.find(c => c.id === db.students.find(s => s.id === studentId)?.classId);
    return {
        levelOf: (studentId: string) => studentClass(studentId)?.level || "",
        className: (studentId: string) => studentClass(studentId)?.name || "—",
        studentName: (id: string) => db.students.find(s => s.id === id)?.name || id,
    };
};
