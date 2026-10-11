import type { GradeBand, Row } from "./types";

export const pad = (n: number, size = 3) => String(n).padStart(size, "0");
/** Local calendar date as YYYY-MM-DD (toISOString would shift to UTC). */
export const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
const today = () => localIso(new Date());

export const gradeFor = (percent: number, bands: GradeBand[]) =>
    bands.find(b => percent >= b.min && percent <= b.max + 0.999) || bands[bands.length - 1] || { id: "—", min: 0, max: 100, point: 0, remark: "Not graded" };

export const nextId = (prefix: string, rows: Row[], size = 3) => {
    const max = rows.reduce((top, row) => {
        const match = row.id.match(/(\d+)$/);
        return row.id.startsWith(prefix) && match ? Math.max(top, Number(match[1])) : top;
    }, 0);
    return `${prefix}${pad(max + 1, size)}`;
};

export const formatDate = (value: string) => {
    if (!value) return "—";
    const date = new Date(value + (value.length === 10 ? "T00:00:00" : ""));
    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

export const initials = (name: string) =>
    name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();

export const todayIso = today;
