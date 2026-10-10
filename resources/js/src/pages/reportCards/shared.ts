/* Report cards (table report_cards): one per student and term, built from the marks of every exam of that term. */
import type { RemoteRow } from "../../lib/remote";

export type ReportCard = RemoteRow & {
    studentId: string; classId: string; academicYear: string; termId: string; term: string;
    totalMarks: number; totalMax: number; average: number; totalPoints: number; gpa: number; grade: string;
    position: number; outOf: number; teacherRemarks: string; principalRemarks: string; status: string; publishedAt: string; updatedBy?: string;
};

export const STATUSES = ["Draft", "Published"];
export const percent = (n: number) => `${Number(n || 0).toFixed(1)}%`;
export const ordinal = (n: number) => {
    if (!n) return "—";
    const s = ["th", "st", "nd", "rd"], v = n % 100;
    return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};
export const escapeHtml = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
