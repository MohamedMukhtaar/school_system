import { ExportFormat, exportSheet, printHeader, printHtml, Sheet } from "../../lib/spreadsheet";
import { ACADEMIC_YEAR, DAYS, PERIODS, SchoolClass, Slot, Teacher } from "../../lib/schoolData";
import { Mode, teachable } from "./helpers";
import { WorkloadRow } from "./workload";

type ExportContext = {
    academicYear: string;
    mode: Mode;
    slots: Slot[];
    shown: Slot[];
    activeClasses: SchoolClass[];
    shift: string;
    classId: string;
    teacherId: string;
    day: string;
    workload: WorkloadRow[];
    className: (id: string) => string;
    teacher: (id: string) => Teacher | undefined;
};

/** One week grid (periods × days) for the slots that pass the filter. */
type IndexedPeriod = (typeof PERIODS)[number] & { index: number };

const periodsForShift = (shift?: string): IndexedPeriod[] => PERIODS
    .map((period, index) => ({ ...period, index }))
    .filter(period => !shift || !period.shift || period.shift === shift);

const gridSheet = (slots: Slot[], filter: (s: Slot) => boolean, describe: (s: Slot) => string, periods = periodsForShift()): Sheet => ({
    headers: ["Period", "Time", ...DAYS],
    rows: periods.map(p => [
        p.label,
        p.time,
        ...DAYS.map(d => p.isBreak ? "Break" : (() => {
            const s = slots.find(x => filter(x) && x.day === d && x.period === p.index);
            return s ? describe(s) : "Free";
        })()),
    ]),
});

/** All active classes against the teaching periods of one day. */
const masterSheet = ({ slots, activeClasses, shift, classId, day, teacher }: ExportContext): Sheet => {
    const periods = teachable.filter(period => !shift || !period.shift || period.shift === shift);
    const classes = activeClasses.filter(item => !classId || item.id === classId);
    return {
    headers: ["Class", ...periods.map(p => `${p.label} (${p.time})`)],
    rows: classes.map(c => [
        c.name,
        ...periods.map(p => {
            const s = slots.find(x => x.classId === c.id && x.day === day && x.period === p.index);
            return s ? `${s.subject} — ${teacher(s.teacherId)?.name || "Unassigned"}` : "Free";
        }),
    ]),
    };
};

/** Exports whatever the current tab shows. */
export const exportTimetableView = (format: ExportFormat, ctx: ExportContext) => {
    const { mode, slots, shown, shift, classId, teacherId, day, workload, className, teacher, academicYear } = ctx;
    if (mode === "class") {
        const selectedClass = ctx.activeClasses.find(item => item.id === classId);
        exportSheet(
            format,
            `Class Timetable ${className(classId)} ${academicYear}`,
            gridSheet(
                slots,
                s => s.classId === classId,
                s => `${s.subject} — ${teacher(s.teacherId)?.name || "Unassigned"}`,
                periodsForShift(selectedClass?.shift),
            ),
            `${className(classId)} · Academic Year ${academicYear}`,
        );
    } else if (mode === "teacher") {
        exportSheet(
            format,
            `Teacher Timetable ${teacher(teacherId)?.name} ${academicYear}`,
            gridSheet(
                slots,
                s => s.teacherId === teacherId && (!shift || ctx.activeClasses.find(item => item.id === s.classId)?.shift === shift),
                s => `${className(s.classId)} — ${s.subject} (${s.room})`,
                periodsForShift(shift),
            ),
            `${teacher(teacherId)?.name} · ${shift} · Academic Year ${academicYear} · ${shown.length} periods / week`,
        );
    } else if (mode === "master") {
        const scope = classId ? className(classId) : `All ${shift} classes`;
        exportSheet(format, `Master Timetable ${day} ${academicYear}`, masterSheet(ctx), `Academic Year ${academicYear} · ${scope} · ${day}`);
    } else {
        exportSheet(format, `Teacher Workload ${academicYear}`, {
            headers: ["Employee ID", "Teacher", "Subject", "Periods / Week", "Max Periods", "Classes", "Status"],
            rows: workload.map(w => [w.id, w.name, w.subject, w.periods, w.maxPeriods, w.classes, w.state]),
        });
    }
};

/** Every class's full week as one flat .xlsx sheet. */
export const exportAllClassTimetables = (slots: Slot[], activeClasses: SchoolClass[], teacher: (id: string) => Teacher | undefined) => {
    exportSheet("xlsx", "All Class Timetables", {
        headers: ["Class", "Day", "Period", "Time", "Subject", "Teacher"],
        rows: activeClasses.flatMap(c => DAYS.flatMap(d => periodsForShift(c.shift).filter(p => !p.isBreak).map(p => {
            const s = slots.find(x => x.classId === c.id && x.day === d && x.period === p.index);
            return [c.name, d, p.label, p.time, s?.subject || "", s ? teacher(s.teacherId)?.name || "" : ""];
        }))),
    });
};

/** Simple printable class schedule. The class room is fixed, so it is not repeated per lesson. */
export const printClassTimetable = (slots: Slot[], schoolClass?: SchoolClass) => {
    if (!schoolClass) return;
    const esc = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const mine = slots.filter(slot => slot.classId === schoolClass.id && slot.status !== "Inactive");
    const days = DAYS.map(day => ({ day, rows: mine.filter(slot => slot.day === day).sort((a, b) => a.period - b.period) })).filter(item => item.rows.length);
    const body = `${printHeader("Weekly Class Timetable", `${schoolClass.name} · ${ACADEMIC_YEAR}`)}
        <div style="background:#354d7d;color:#fff;text-align:center;padding:9px;font-size:20px;font-weight:700;margin-bottom:10px">${esc(schoolClass.name)}</div>
        ${days.map(({ day, rows }) => `<h2 style="background:#dce3f4;color:#354d7d;text-align:center;margin:10px 0 0;padding:5px">${esc(day)}</h2>
        <table><thead><tr><th>Subject</th><th>Time</th></tr></thead><tbody>${rows.map(slot => {
            const period = PERIODS[slot.period];
            return `<tr><td>${esc(slot.subject)}</td><td>${esc(slot.startTime && slot.endTime ? `${slot.startTime}–${slot.endTime}` : period?.time || "")}</td></tr>`;
        }).join("")}</tbody></table>`).join("")}`;
    printHtml(`Weekly Class Timetable - ${schoolClass.name}`, body);
};
