/* Shared pieces of the Exam Results page. */
import type { Exam, Rec, SchoolClass, Student } from "../../lib/schoolData";
import type { IconName } from "../../components/Icon";

export type Tab = "sheet" | "entry" | "sheets" | "slip";
export const TABS: { id: Tab; label: string; icon: IconName }[] = [
    { id: "sheet", label: "Result Sheet", icon: "chart" },
    { id: "entry", label: "Marks Entry", icon: "edit" },
    { id: "sheets", label: "Marks Sheets", icon: "file" },
    { id: "slip", label: "Result Slip", icon: "receipt" },
];

export const escapeHtml = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
export const gradeClass = (grade: string) => `grade-badge g-${grade.replace("+", "plus")}`;

/** What every part of the page works on: the chosen exam and class and the class roster. */
export type Selection = { exam?: Exam; cls?: SchoolClass; roster: Student[]; subjects: string[] };
export type { Rec };
