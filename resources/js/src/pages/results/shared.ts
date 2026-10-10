/* Shared pieces of the Exam Results page. */
import type { Exam, Rec, SchoolClass, Student } from "../../lib/schoolData";

export type Tab = "sheet" | "entry" | "sheets" | "slip";
export const TABS: [Tab, string][] = [["sheet", "Result Sheet"], ["entry", "Marks Entry"], ["sheets", "Marks Sheets"], ["slip", "Result Slip"]];

export const escapeHtml = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
export const gradeClass = (grade: string) => `grade-badge g-${grade.replace("+", "plus")}`;

/** What every part of the page works on: the chosen exam and class and the class roster. */
export type Selection = { exam?: Exam; cls?: SchoolClass; roster: Student[]; subjects: string[] };
export type { Rec };
