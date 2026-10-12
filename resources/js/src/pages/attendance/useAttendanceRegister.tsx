import { useMemo } from "react";
import StatusBadge from "../../components/StatusBadge";
import type { Column } from "../../components/DataTable";
import type { Attendance as AttendanceRecord, Student } from "../../lib/schoolData";

export type RegisterRow = { id: string; rollNo: string; name: string; date: string; time: string; marks: Record<string, string>; present: number; absent: number; rate: number };

const dayHeader = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { day: "2-digit", month: "short" });

/** Attendance register of a class: the last 10 recorded days per student, with totals and rate. */
export function useAttendanceRegister(attendance: AttendanceRecord[], classId: string, roster: Student[], rollNumbers: Record<string, string>, version: number) {
    const sessions = useMemo(() => [...new Map(attendance.filter(a => a.classId === classId).map(a => [`${a.date}|${a.period}`, { date: a.date, period: a.period, subject: a.subject || "" }])).values()]
        .sort((a, b) => `${a.date}|${a.period}`.localeCompare(`${b.date}|${b.period}`)).slice(-10), [attendance, classId]);

    const register = useMemo<RegisterRow[]>(() => roster.map(s => {
        const mine = attendance.filter(a => a.studentId === s.id);
        const latest = [...mine].sort((a, b) => `${b.date}|${b.recordedAt || ""}`.localeCompare(`${a.date}|${a.recordedAt || ""}`))[0];
        const present = mine.filter(a => a.status === "Present" || a.status === "Late").length;
        return {
            id: s.id,
            rollNo: rollNumbers[s.id] || "",
            name: s.name,
            date: latest?.date || "",
            time: latest?.recordedAt ? new Date(latest.recordedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : "",
            marks: Object.fromEntries(sessions.map(session => { const key = `${session.date}|${session.period}`; return [key, mine.find(a => a.date === session.date && a.period === session.period)?.status || ""]; })),
            present,
            absent: mine.filter(a => a.status === "Absent").length,
            rate: mine.length ? present / mine.length * 100 : 0,
        };
    }), [roster, sessions, rollNumbers, version]); // eslint-disable-line react-hooks/exhaustive-deps

    const registerColumns: Column<RegisterRow>[] = [
        { key: "rollNo", header: "Roll No", align: "center" },
        { key: "name", header: "Student", render: r => <b className="text-title">{r.name}</b> },
        { key: "date", header: "Date", value: r => r.date, render: r => r.date ? new Date(`${r.date}T00:00:00`).toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" }) : "—" },
        { key: "time", header: "Time", value: r => r.time, render: r => r.time || "—" },
        ...sessions.map(session => {
            const key = `${session.date}|${session.period}`;
            return ({
            key,
            header: `${dayHeader(session.date)} · P${session.period}${session.subject ? ` · ${session.subject}` : ""}`,
            align: "center" as const,
            value: (r: RegisterRow) => r.marks[key] || "",
            render: (r: RegisterRow) => r.marks[key]
                ? <span className={`att-mark ${r.marks[key].toLowerCase()}`} title={r.marks[key]}>{r.marks[key][0]}</span>
                : "—",
        });}),
        { key: "present", header: "Present", align: "center" },
        { key: "absent", header: "Absent", align: "center" },
        { key: "rate", header: "Rate", value: r => Number(r.rate.toFixed(1)), render: r => <StatusBadge value={`${r.rate.toFixed(0)}%`}/> },
    ];

    return { register, registerColumns };
}
