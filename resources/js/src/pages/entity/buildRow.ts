import { Collections, nextId, Rec } from "../../lib/schoolData";
import type { EntityConfig, Field } from "../../lib/entities";
import { ChoiceMap, norm } from "./helpers";

export type BuildResult = { row?: Rec; errors: string[] };

/** New record ids come from Numbering & References when the module has a rule, otherwise from its prefix. */
export const newEntityId = (config: EntityConfig, row: Rec, taken: Rec[]) => config.idGenerator
    ? config.idGenerator(row, taken.map(r => String(r.id)))
    : nextId(config.idPrefix || "", taken, config.idSize);

type BuildContext = {
    config: EntityConfig;
    db: Collections;
    rows: Rec[];
    choices: ChoiceMap;
    formFields: Field[];
};

/** Converts raw string values into a record and validates it. */
export function buildEntityRow(
    { config, db, rows, choices, formFields }: BuildContext,
    input: Record<string, string>,
    editingId: string | null,
    base: Rec | null,
): BuildResult {
    const problems: string[] = [];
    const row: Rec = { ...(base || {}), id: "" };
    formFields.forEach(f => {
        // blank cells (e.g. in imports) fall back to the field's default
        const value = (input[f.key] ?? "").trim()
            || String((typeof f.default === "function" ? f.default(db) : f.default) ?? "");
        if (!value) {
            if (f.required) problems.push(`${f.label} is required`);
            row[f.key] = f.type === "number" || f.type === "money" ? (f.required ? 0 : "") : "";
            return;
        }
        if (f.type === "number" || f.type === "money") {
            const n = Number(value);
            if (Number.isNaN(n)) problems.push(`${f.label} must be a number`);
            else if ((f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) {
                problems.push(`${f.label} must be between ${f.min ?? "…"} and ${f.max ?? "…"}`);
            }
            row[f.key] = n;
            return;
        }
        if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) problems.push(`${f.label} is not a valid email`);
        if (f.type === "time" && !/^\d{2}:\d{2}$/.test(value)) problems.push(`${f.label} must be HH:MM`);
        const options = choices[f.key];
        if (options) {
            // accept the stored value, the display name, or the hint (e.g. a code) — imports use names
            const match = options.find(c => norm(c.value) === norm(value) || norm(c.label) === norm(value))
                || options.find(c => c.hint && norm(c.hint.split(" · ")[0]) === norm(value));
            if (!match) problems.push(`${f.label} "${value}" is not a valid option`);
            row[f.key] = match?.value ?? value;
            return;
        }
        row[f.key] = value;
    });
    if (input.photo !== undefined) row.photo = input.photo;
    if (config.idMode === "manual") row.id = String(row.id || input.id || "").trim();
    else row.id = editingId || input.id?.trim() || "";
    if (problems.length) return { errors: problems };
    const custom = config.validate?.(row, db, editingId) || [];
    if (config.idMode === "manual" && row.id !== editingId && rows.some(r => r.id === row.id)) {
        custom.push(`${config.idLabel} ${row.id} already exists`);
    }
    return custom.length ? { errors: custom } : { row, errors: [] };
}
