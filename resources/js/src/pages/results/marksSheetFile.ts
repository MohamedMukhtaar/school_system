/* The marks sheet a teacher fills offline: one Excel file per class and subject, with the students already listed.
   The Exam, Class and Subject columns travel with the file, so an uploaded sheet goes back to the right place. */
import { readSpreadsheet } from "../../lib/spreadsheet";
import { writeXlsx } from "../../lib/spreadsheet/xlsxWrite";
import { safeFileName } from "../../lib/spreadsheet/exportName";
import type { Exam, Result, SchoolClass, Student } from "../../lib/schoolData";

export const SHEET_HEADERS = ["Admission No", "Student Name", "Marks", "Remarks", "Exam", "Class", "Subject", "Max Marks"];

export const sheetName = (exam: Exam, cls: SchoolClass, subject: string) => safeFileName(`Marks ${cls.name} ${subject} ${exam.name}`);

/** Downloads the sheet; marks already saved are filled in so a teacher can correct them. */
export const downloadMarksSheet = (exam: Exam, cls: SchoolClass, subject: string, roster: Student[], results: Result[]) => {
    const saved = (id: string) => results.find(r => r.examId === exam.id && r.studentId === id && r.subject === subject);
    writeXlsx(sheetName(exam, cls, subject), {
        headers: SHEET_HEADERS,
        rows: roster.map(s => [s.id, s.name, saved(s.id)?.marks ?? "", saved(s.id)?.remarks || "", exam.name, cls.name, subject, exam.maxMarks || 100]),
    }, subject);
};

export type ParsedSheet = { examId: string; classId: string; subject: string; rows: Result[]; problems: string[]; skipped: number };

/** Reads an uploaded sheet and checks every row (student of the class, marks between 0 and the maximum). */
export async function readMarksSheet(file: File, ctx: { exams: Exam[]; classes: SchoolClass[]; students: Student[]; subjects: string[] }): Promise<ParsedSheet> {
    const { headers, rows } = await readSpreadsheet(file);
    const need = ["Admission No", "Marks"];
    const missing = need.filter(h => !headers.some(x => x.toLowerCase() === h.toLowerCase()));
    if (missing.length) throw new Error(`This is not a marks sheet: the column ${missing.join(", ")} is missing. Download the sheet from Exam Results → Marks Sheets.`);
    const get = (row: Record<string, string>, header: string) => row[headers.find(h => h.toLowerCase() === header.toLowerCase()) || header] ?? "";
    const first = rows.find(r => get(r, "Exam") || get(r, "Subject")) || {};
    const exam = ctx.exams.find(e => e.name === get(first, "Exam") || e.id === get(first, "Exam"));
    const cls = ctx.classes.find(c => c.name === get(first, "Class") || c.id === get(first, "Class"));
    const subject = ctx.subjects.find(s => s.toLowerCase() === get(first, "Subject").toLowerCase()) || "";
    if (!exam || !cls || !subject) throw new Error("The Exam, Class or Subject written in the sheet was not found. Download a new sheet and copy the marks into it.");

    const max = exam.maxMarks || 100;
    const problems: string[] = [];
    const out: Result[] = [];
    let skipped = 0;
    rows.forEach((row, i) => {
        const line = i + 2;
        const id = get(row, "Admission No"), marks = get(row, "Marks");
        if (!id && !marks) return;
        if (get(row, "Exam") && get(row, "Exam") !== exam.name) { problems.push(`Row ${line}: a different exam (${get(row, "Exam")})`); return; }
        if (get(row, "Subject") && get(row, "Subject").toLowerCase() !== subject.toLowerCase()) { problems.push(`Row ${line}: a different subject (${get(row, "Subject")})`); return; }
        const student = ctx.students.find(s => s.id.toLowerCase() === id.toLowerCase());
        if (!student || student.classId !== cls.id) { problems.push(`Row ${line}: ${id || "no admission no"} is not a student of ${cls.name}`); return; }
        if (marks === "") { skipped++; return; }
        const value = Number(marks);
        if (Number.isNaN(value) || value < 0 || value > max) { problems.push(`Row ${line}: ${student.name} — "${marks}" is not a mark between 0 and ${max}`); return; }
        out.push({ id: `${exam.id}|${student.id}|${subject}`, examId: exam.id, studentId: student.id, subject, marks: value, maxMarks: max, remarks: get(row, "Remarks") });
    });
    return { examId: exam.id, classId: cls.id, subject, rows: out, problems, skipped };
}
