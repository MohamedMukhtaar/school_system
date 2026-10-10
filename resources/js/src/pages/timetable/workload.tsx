import { Column } from "../../components/DataTable";
import { DAYS, Slot, Teacher } from "../../lib/schoolData";
import { teachable } from "./helpers";

/** Weekly load per active teacher, with a Balanced / Overloaded / Under-utilised state. */
export const buildWorkload = (activeTeachers: Teacher[], slots: Slot[], className: (id: string) => string) =>
    activeTeachers.map(t => {
        const mine = slots.filter(s => s.teacherId === t.id);
        const state = mine.length > t.maxPeriods ? "Overloaded" : mine.length < t.maxPeriods * 0.5 ? "Under-utilised" : "Balanced";
        return {
            ...t,
            periods: mine.length,
            classes: [...new Set(mine.map(s => className(s.classId)))].join(", "),
            classCount: new Set(mine.map(s => s.classId)).size,
            free: DAYS.length * teachable.length - mine.length,
            state,
        };
    });

export type WorkloadRow = ReturnType<typeof buildWorkload>[number];

export const workloadColumns: Column<WorkloadRow>[] = [
    { key: "id", header: "Employee ID", render: w => <b className="record-id">{w.id}</b> },
    { key: "name", header: "Teacher" },
    { key: "subject", header: "Subject" },
    {
        key: "periods",
        header: "Periods / Week",
        render: w => <div className="capacity-cell">
            <span><b>{w.periods}</b> / {w.maxPeriods}</span>
            <i><em className={w.periods > w.maxPeriods ? "over" : ""} style={{ width: `${Math.min(100, w.periods / w.maxPeriods * 100)}%` }}/></i>
        </div>,
    },
    { key: "classCount", header: "Classes" },
    { key: "free", header: "Free Periods" },
    {
        key: "state",
        header: "Status",
        render: w => <span className={`status-pill ${w.state === "Overloaded" ? "overdue" : w.state === "Balanced" ? "" : "pending"}`}>
            <i/> {w.state}
        </span>,
    },
];
