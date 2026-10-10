/* Column mapping and row validation of an uploaded spreadsheet. */
import type { BuildRow, ImportField, Parsed } from "./types";

export const normalise = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

export const toIsoDate = (value: string) => {
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(value)) {
        const [y, m, d] = value.split("-");
        return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    const match = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (match) {
        // treat as day/month/year unless the first part can only be a month
        const [, a, b, y] = match;
        const [day, month] = Number(a) > 12 ? [a, b] : Number(b) > 12 ? [b, a] : [a, b];
        return `${y}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? ""
        : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

/** Matches the file headers to the fields; returns the mapping, unknown headers and missing required columns. */
export const mapHeaders = (headers: string[], fields: ImportField[]) => {
    const mapping: Record<string, ImportField> = {};
    const unknown: string[] = [];
    headers.forEach(header => {
        const field = fields.find(f => [f.label, f.key, ...(f.aliases || [])].some(name => normalise(name) === normalise(header)));
        if (field) mapping[header] = field; else if (header) unknown.push(header);
    });
    const mapped = new Set(Object.values(mapping).map(f => f.key));
    const missingRequired = fields.filter(f => f.required && !mapped.has(f.key)).map(f => f.label);
    return { mapping, unknown, missingRequired };
};

/** Normalises one value in place (values[field.key]) and records any error. */
const checkField = (field: ImportField, values: Record<string, string>, errors: string[]) => {
    const value = (values[field.key] ?? "").trim();
    if (!value) {
        if (field.required) errors.push(`${field.label} is required`);
        values[field.key] = "";
        return;
    }
    if (field.options) {
        const option = field.options.find(o => normalise(o) === normalise(value));
        if (option) values[field.key] = option; else errors.push(`${field.label} "${value}" is not valid`);
    } else if (field.type === "number") {
        const number = Number(value);
        if (Number.isNaN(number)) errors.push(`${field.label} must be a number`);
        else if ((field.min !== undefined && number < field.min) || (field.max !== undefined && number > field.max)) {
            errors.push(`${field.label} must be between ${field.min ?? "-∞"} and ${field.max ?? "∞"}`);
        } else values[field.key] = String(number);
    } else if (field.type === "date") {
        const iso = toIsoDate(value);
        if (iso) values[field.key] = iso; else errors.push(`${field.label} "${value}" is not a valid date`);
    } else if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors.push(`${field.label} is not a valid email`);
    else values[field.key] = value;
};

/** Validates and converts every row of the file. */
export function parseRows<T extends { id: string }>(
    rows: Record<string, string>[],
    mapping: Record<string, ImportField>,
    fields: ImportField[],
    build: BuildRow<T>,
    existingIds: Set<string>,
): Parsed<T>[] {
    const seen = new Set<string>();
    return rows.map((raw, index): Parsed<T> => {
        const line = index + 2;
        const values: Record<string, string> = {};
        const errors: string[] = [];
        Object.entries(raw).forEach(([header, value]) => { const field = mapping[header]; if (field) values[field.key] = value; });
        fields.forEach(field => checkField(field, values, errors));
        const built: { row?: T; errors: string[] } = errors.length ? { errors: [] } : build(values, line);
        errors.push(...built.errors);
        const row = errors.length ? undefined : built.row;
        if (row && seen.has(row.id)) errors.push(`Duplicate ID ${row.id} in this file`);
        if (row) seen.add(row.id);
        return { line, values, row: errors.length ? undefined : row, errors, exists: !!row && existingIds.has(row.id) };
    });
}
