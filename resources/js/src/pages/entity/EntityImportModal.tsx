import ImportModal, { ImportField } from "../../components/ImportModal";
import { CollectionApi, Collections, Rec } from "../../lib/schoolData";
import { apiError } from "../../lib/remote";
import type { EntityConfig, Field } from "../../lib/entities";
import { ChoiceMap, LabelFn, NEW_ID } from "./helpers";
import type { BuildResult } from "./buildRow";

type Props = {
    open: boolean;
    onClose: () => void;
    config: EntityConfig;
    db: Collections;
    rows: Rec[];
    api: CollectionApi<Rec>;
    choices: ChoiceMap;
    label: LabelFn;
    formFields: Field[];
    buildRow: (input: Record<string, string>, editingId: string | null, base: Rec | null) => BuildResult;
    newId: (row: Rec, taken: Rec[]) => string;
};

const importType = (f: Field) => f.type === "number" || f.type === "money"
    ? "number" as const
    : f.type === "date" ? "date" as const : f.type === "email" ? "email" as const : "text" as const;

/** Spreadsheet import of a module: one column per form field, existing ids update their record. */
export default function EntityImportModal({ open, onClose, config, db, rows, api, choices, label, formFields, buildRow, newId }: Props) {
    const importFields: ImportField[] = [
        ...(config.idMode === "auto"
            ? [{ key: "id", label: config.idLabel, aliases: ["id"], hint: "Leave empty to create a new record; an existing ID updates that record" }]
            : []),
        ...formFields.filter(f => f.import !== false).map(f => ({
            key: f.key,
            label: f.label,
            required: f.required,
            aliases: f.aliases,
            options: f.options,
            type: importType(f),
            hint: f.choices ? `Name or code, e.g. ${choices[f.key]?.[0]?.label ?? ""}` : f.hint,
        })),
    ];
    const sampleRows = rows.slice(0, 2).map(r => importFields.map(f => f.key === "id"
        ? String(r.id)
        : label(config.fields.find(x => x.key === f.key)!, r[f.key])));

    const build = (input: Record<string, string>, line: number) => {
        const existing = input.id ? rows.find(r => r.id === input.id) || null : null;
        const built = buildRow(input, existing?.id ?? null, existing);
        if (!built.row) return built;
        return { row: built.row.id ? built.row : { ...built.row, id: `${NEW_ID}${line}` }, errors: [] };
    };

    const onImport = (items: Rec[]) => {
        const assigned: Rec[] = [];
        items.forEach(item => assigned.push(item.id.startsWith(NEW_ID) ? { ...item, id: newId(item, [...rows, ...assigned]) } : item));
        const result = api.upsertMany(assigned);
        if (result instanceof Promise) {
            return result.then(counts => {
                if (config.afterSave) assigned.forEach(row => config.afterSave!(row, db));
                return counts;
            }, error => { throw new Error(apiError(error)); });
        }
        if (config.afterSave) assigned.forEach(row => config.afterSave!(row, db));
        return result;
    };

    return <ImportModal<Rec>
        open={open}
        onClose={onClose}
        title={config.title}
        fields={importFields}
        existingIds={new Set(rows.map(r => r.id))}
        build={build}
        onImport={onImport}
        sampleRows={sampleRows}/>;
}
