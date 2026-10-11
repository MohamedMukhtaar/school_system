/* Focused exam printouts: room lists, roll-number hall allocation and student exam cards. */
import { printHeader, printHtml } from "../../lib/spreadsheet";
import { formatDate, Rec, SchoolClass, Student } from "../../lib/schoolData";

export type Seat = { id: string; examId: string; studentId: string; classId: string; room: string; seat: number };
type Data = { examName: string; classes: SchoolClass[]; students: Student[]; schedules: Rec[]; seats: Seat[]; staffName: (id: string) => string; rollNo: (studentId: string, classId?: string) => string };

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const weekday = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { weekday: "long" });
const papersOf = (classId: string, schedules: Rec[]) => schedules.filter(s => s.classId === classId && s.status !== "Cancelled")
    .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
const page = (html: string, last: boolean) => `<section class="${last ? "" : "page-break"}">${html}</section>`;

const papersTable = (classId: string, d: Data) => `<table><thead><tr><th>Date</th><th>Day</th><th>Time</th><th>Subject</th><th>Invigilator</th></tr></thead><tbody>${
    papersOf(classId, d.schedules).map(p => `<tr><td>${formatDate(String(p.date))}</td><td>${weekday(String(p.date))}</td><td>${esc(p.startTime)} – ${esc(p.endTime)}</td><td><b>${esc(p.subject)}</b></td><td>${esc(d.staffName(String(p.invigilatorId || "")) || "—")}</td></tr>`).join("")
    || `<tr><td colspan="5">No papers scheduled for this class.</td></tr>`}</tbody></table>`;

/** Door list of each room: seat, student and class. */
export const printRoomLists = (d: Data) => {
    const rooms = [...new Set(d.seats.map(s => s.room))].sort();
    return printHtml(`Room Lists ${d.examName}`, rooms.map((room, i) => {
        const list = d.seats.filter(s => s.room === room).sort((a, b) => a.seat - b.seat);
        const html = `${printHeader(`${room} · Room List`, `${d.examName} · ${list.length} students`)}
            <table><thead><tr><th>Seat</th><th>Roll No</th><th>Student</th><th>Class</th><th>Signature</th></tr></thead><tbody>${
            list.map(s => `<tr><td><b>${s.seat}</b></td><td>${esc(d.rollNo(s.studentId, s.classId))}</td><td>${esc(d.students.find(p => p.id === s.studentId)?.name)}</td><td>${esc(d.classes.find(c => c.id === s.classId)?.name)}</td><td style="width:120px"></td></tr>`).join("")
            }</tbody></table>`;
        return page(html, i === rooms.length - 1);
    }).join(""));
};

/** Compact hall allocation summary: roll-number ranges, student totals and hall number. */
export const printHallSummary = (d: Data) => {
    const groups = [...new Set(d.seats.map(seat => `${seat.classId}|${seat.room}`))].map(key => {
        const [classId, room] = key.split("|");
        const list = d.seats.filter(seat => seat.classId === classId && seat.room === room)
            .sort((a, b) => d.rollNo(a.studentId, classId).localeCompare(d.rollNo(b.studentId, classId), undefined, { numeric: true }));
        return { classId, room, list };
    });
    const byClass = [...new Set(groups.map(group => group.classId))];
    return printHtml(`Hall Allocation ${d.examName}`, byClass.map((classId, pageIndex) => {
        const rows = groups.filter(group => group.classId === classId);
        const cls = d.classes.find(item => item.id === classId);
        const html = `${printHeader(`${cls?.name || classId} · Hall Allocation`, d.examName)}
            <table><thead><tr><th>SN</th><th>From Roll No</th><th>To Roll No</th><th># of Students</th><th>Hall No</th></tr></thead><tbody>
            ${rows.map((group, index) => `<tr><td>${index + 1}</td><td>${esc(group.list[0] ? d.rollNo(group.list[0].studentId, group.classId) : "—")}</td><td>${esc(group.list.length ? d.rollNo(group.list[group.list.length - 1].studentId, group.classId) : "—")}</td><td>${group.list.length}</td><td>${esc(group.room)}</td></tr>`).join("")}
            <tr><td colspan="3"><b>Total</b></td><td><b>${rows.reduce((sum, group) => sum + group.list.length, 0)}</b></td><td></td></tr></tbody></table>`;
        return page(html, pageIndex === byClass.length - 1);
    }).join(""));
};

/** Exam cards: one per student with room, seat and the class's papers (four per page). */
export const printStudentCards = (classIds: string[], d: Data) => {
    const cards = classIds.flatMap(classId => d.students.filter(s => s.classId === classId).sort((a, b) => a.name.localeCompare(b.name)).map(s => {
        const seat = d.seats.find(x => x.studentId === s.id);
        const cls = d.classes.find(c => c.id === classId);
        const papers = papersOf(classId, d.schedules).map(p => `<tr><td>${formatDate(String(p.date))}</td><td>${esc(p.startTime)}</td><td>${esc(p.subject)}</td></tr>`).join("");
        return `<div style="border:1px solid #c9d1d9;border-radius:8px;padding:10px;page-break-inside:avoid">
            <div style="display:flex;justify-content:space-between;border-bottom:2px solid #fe9f43;padding-bottom:6px;margin-bottom:6px"><b>EXAM CARD</b><span>${esc(d.examName)}</span></div>
            <div><b style="font-size:13px">${esc(s.name)}</b> · Roll No: ${esc(d.rollNo(s.id, classId))}</div>
            <div>Class: <b>${esc(cls?.name)}</b> · Room: <b>${esc(seat?.room || "—")}</b> · Seat: <b>${seat ? seat.seat : "—"}</b></div>
            <table style="margin:6px 0 0;font-size:10px"><thead><tr><th>Date</th><th>Time</th><th>Subject</th></tr></thead><tbody>${papers}</tbody></table></div>`;
    }));
    const pages: string[] = [];
    for (let i = 0; i < cards.length; i += 4) pages.push(`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${cards.slice(i, i + 4).join("")}</div>`);
    return printHtml(`Exam Cards ${d.examName}`, pages.map((p, i) => page(p, i === pages.length - 1)).join(""));
};
