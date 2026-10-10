import type { Json, RemoteRow } from "./types";

export const apiId = (row: RemoteRow) => row.apiId ?? Number(row.id);

const title = (value: unknown) => {
    const text = String(value ?? "");
    return text ? text[0].toUpperCase() + text.slice(1) : "";
};
export const cap = title;
export const lower = (value: unknown) => String(value ?? "").toLowerCase();
export const editorName = (row: Json) => row.editor?.name || row.created_by_user?.name || "";
