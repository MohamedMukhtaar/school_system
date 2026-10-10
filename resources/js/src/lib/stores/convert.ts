/* Small converters shared by the store specs: database values ↔ the values the screens show. */
import { apiId, cap, editorName, Json, lower, RemoteRow, RemoteStore } from "../remote";

export type Store = RemoteStore<RemoteRow>;

export const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
export const num = (value: unknown) => Number(value) || 0;
/** "08:00:00" → "08:00" */
export const time = (value: unknown) => text(value).slice(0, 5);
/** "2026-10-08T00:00:00Z" → "2026-10-08" */
export const day = (value: unknown) => text(value).slice(0, 10);
/** "Who" column: the user who last changed the row. */
export const who = (row: Json) => ({ updatedBy: editorName(row) || undefined });
export const orNull = (value: unknown) => (value === "" || value === undefined ? null : value);
export const today = () => new Date().toISOString().slice(0, 10);

/** "first_name" + "last_name" → "Amina Ali" */
export const fullName = (r: Json) => [r.first_name, r.last_name].filter(Boolean).join(" ");
/** "Amina Ali Hassan" → first_name "Amina", last_name "Ali Hassan" */
export const splitName = (name: unknown) => {
    const parts = text(name).trim().split(/\s+/);
    return { first_name: parts[0] || "", last_name: parts.slice(1).join(" ") };
};
/** "Area, Village, District" of an address row. */
export const placeLabel = (a?: RemoteRow) => (a ? [a.area, a.village, a.district].filter(Boolean).join(", ") : "");

/** "Bank Transfer" ↔ "bank_transfer" */
export const snake = (label: unknown) => lower(label).replace(/\s+/g, "_");
export const words = (value: unknown) => text(value).split("_").map(cap).join(" ");

/** Screen id of a row from its database id. */
export const ui = (store: Store, id: unknown) => store.byApi(id)?.id ?? "";
/** Database id of a row from its screen id. */
export const dbId = (store: Store, id: unknown): number | null => {
    if (id === undefined || id === null || id === "") return null;
    const row = store.rows.find(r => r.id === String(id));
    return row ? apiId(row) : null;
};
/** Database id of a row from its name (subjects, rooms, levels, shifts …). */
export const dbIdByName = (store: Store, name: unknown): number | null => {
    if (!name) return null;
    const row = store.rows.find(r => String(r.name) === String(name));
    return row ? apiId(row) : null;
};
