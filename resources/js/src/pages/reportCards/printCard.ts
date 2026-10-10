/* Printable term report card: every subject with the marks of each exam of the term. */
import { printHeader, printHtml } from "../../lib/spreadsheet";
import type { Exam, Result, SchoolClass, Student } from "../../lib/schoolData";
import { escapeHtml, ordinal, percent, ReportCard } from "./shared";

type Data = { students: Student[]; classes: SchoolClass[]; exams: Exam[]; results: Result[]; subjects: string[] };

const cardHtml = (card: ReportCard, { students, classes, exams, results, subjects }: Data) => {
    const student = students.find(s => s.id === card.studentId);
    const cls = classes.find(c => c.id === card.classId);
    const termExams = exams.filter(e => (e.term === card.termId || e.termName === card.term) && e.academicYear === card.academicYear);
    const marks = (examId: string, subject: string) => results.find(r => r.examId === examId && r.studentId === card.studentId && r.subject === subject);
    const rows = subjects.map(subject => {
        const cells = termExams.map(e => marks(e.id, subject));
        if (cells.every(c => !c)) return "";
        const got = cells.reduce((a, c) => a + (c?.marks || 0), 0), max = cells.reduce((a, c) => a + (c ? c.maxMarks || 100 : 0), 0);
        return `<tr><td>${escapeHtml(subject)}</td>${cells.map(c => `<td>${c ? `${c.marks}${c.grade ? ` (${c.grade})` : ""}` : "—"}</td>`).join("")}<td><b>${got} / ${max}</b></td><td>${max ? percent(got / max * 100) : "—"}</td></tr>`;
    }).join("");
    return `${printHeader("Student Report Card", `${card.term} · Academic Year ${card.academicYear}`)}
        <div class="kpis"><div><small>Student</small><b>${escapeHtml(student?.name)}</b></div><div><small>Admission No</small><b>${escapeHtml(card.studentId)}</b></div><div><small>Class</small><b>${escapeHtml(cls?.name)}</b></div><div><small>Status</small><b>${card.status}</b></div></div>
        <table><thead><tr><th>Subject</th>${termExams.map(e => `<th>${escapeHtml(e.name)}</th>`).join("")}<th>Total</th><th>Percent</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="kpis"><div><small>Total</small><b>${card.totalMarks} / ${card.totalMax}</b></div><div><small>Average</small><b>${percent(card.average)}</b></div><div><small>GPA</small><b>${card.gpa.toFixed(2)}</b></div><div><small>Grade</small><b>${card.grade || "—"}</b></div><div><small>Position</small><b>${ordinal(card.position)} of ${card.outOf}</b></div></div>
        <table><tr><th style="width:170px">Class Teacher Remarks</th><td>${escapeHtml(card.teacherRemarks) || "&nbsp;"}</td></tr><tr><th>Principal Remarks</th><td>${escapeHtml(card.principalRemarks) || "&nbsp;"}</td></tr><tr><th>Signatures</th><td style="height:50px">Class Teacher: ____________________ &nbsp;&nbsp; Principal: ____________________ &nbsp;&nbsp; Parent: ____________________</td></tr></table>`;
};

export const printReportCards = (cards: ReportCard[], data: Data, title: string) =>
    printHtml(title, cards.map((card, i) => `<section class="${i < cards.length - 1 ? "page-break" : ""}">${cardHtml(card, data)}</section>`).join(""));
