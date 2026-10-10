import { Column } from "../../components/DataTable";
import { FilterKey, Ctx } from "./types";

export const sum = <T,>(rows: T[], key: keyof T) => rows.reduce((a, r) => a + (Number(r[key]) || 0), 0);
export const money2 = (value: number) =>
    `${value < 0 ? "−" : ""}$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const moneyCols = (...cols: [string, string][]): Column<any>[] =>
    cols.map(([key, header]) => ({
        key,
        header,
        align: "right" as const,
        value: (r: any) => Number(r[key]) || 0,
        render: (r: any) => money2(Number(r[key]) || 0),
    }));
export const statusPill = (value: string, bad = false, warn = false) => (
    <span className={`status-pill ${bad ? "overdue" : warn ? "pending" : ""}`}>
        <i /> {value}
    </span>
);
export const ageOf = (dob: string) => {
    if (!dob) return 0;
    const d = new Date(dob),
        now = new Date();
    return now.getFullYear() - d.getFullYear() - (now < new Date(now.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
};

export const levelOf = (ctx: Ctx, classId: string) => ctx.classes.find(c => c.id === classId)?.level;
export const filterClasses = (ctx: Ctx, f: Record<FilterKey, string>) =>
    ctx.classes.filter(c => (!f.class || c.id === f.class) && (!f.level || c.level === f.level));
export const filterStudents = (ctx: Ctx, f: Record<FilterKey, string>, activeOnly = false) =>
    ctx.students.filter(
        s =>
            (!f.class || s.classId === f.class) &&
            (!f.level || levelOf(ctx, s.classId) === f.level) &&
            (!f.gender || s.gender === f.gender) &&
            (!f.status ? !activeOnly || s.status === "Active" : s.status === f.status),
    );

export const initialsOf = (name: string) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w[0])
        .join("")
        .toUpperCase() || "SC";
