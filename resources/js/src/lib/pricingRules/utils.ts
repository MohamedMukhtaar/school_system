import type { Award } from "./types";

export const stamp = () => new Date().toISOString();
export const today = () => stamp().slice(0, 10);
export const nextId = (prefix: string, rows: { id: string }[], size = 4) =>
    `${prefix}-${String(rows.reduce((max, row) => Math.max(max, Number(row.id.split("-").pop()) || 0), 0) + 1).padStart(size, "0")}`;
export const round = (value: number) => Math.round(value * 100) / 100;

export const covers = (appliesTo: string[], feeName: string) => !appliesTo.length || appliesTo.includes(feeName);
export const inRange = (award: Award, on: string) => award.startDate <= on && (!award.endDate || on <= award.endDate);
