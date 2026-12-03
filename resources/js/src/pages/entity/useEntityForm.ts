import { ChangeEvent, FormEvent, useState } from "react";
import { toast } from "sonner";
import { CollectionApi, Collections, Rec, reloadCollection } from "../../lib/schoolData";
import { apiError } from "../../lib/remote";
import type { EntityConfig } from "../../lib/entities";
import { ChoiceMap, uploadPhotoFile } from "./helpers";
import { buildEntityRow, newEntityId } from "./buildRow";

type Options = {
    config: EntityConfig;
    db: Collections;
    rows: Rec[];
    api: CollectionApi<Rec>;
    choices: ChoiceMap;
};

/** State and actions of the add / edit form (also provides the row builder used by imports). */
export function useEntityForm({ config, db, rows, api, choices }: Options) {
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<Rec | null>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    const [initialValues, setInitialValues] = useState<Record<string, string>>({});
    const [errors, setErrors] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);

    // generated fields (codes) are filled in by the system, never typed
    const formFields = config.fields.filter(f => !f.generated);
    const defaults = () => Object.fromEntries(formFields.map(f => [
        f.key,
        f.fixed
            ? (typeof f.default === "function" ? f.default(db) : f.default ?? "")
            : f.type === "select" && f.required && f.default === undefined ? ""
                : typeof f.default === "function" ? f.default(db) : f.default ?? "",
    ]));

    const openCreate = (preset: Record<string, string> = {}) => {
        setEditing(null);
        setErrors([]);
        setValues({ ...defaults(), ...preset });
        setInitialValues({});
        setFormOpen(true);
    };
    const openEdit = (row: Rec) => {
        const current = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")]));
        if (config.key === "students") {
            current.parentMode = current.parentId ? "Existing Parent" : "New Parent";
            current.addressMode = current.addressId ? "Existing Address" : "New Address";
        }
        setEditing(row);
        setErrors([]);
        setValues(current);
        setInitialValues(current);
        setFormOpen(true);
    };
    const close = () => setFormOpen(false);

    // when editing, the Save button stays disabled until a value differs from the saved record
    const dirty = !editing
        || Object.keys({ ...initialValues, ...values }).some(key => (values[key] ?? "") !== (initialValues[key] ?? ""));
    const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }));

    const newId = (row: Rec, taken: Rec[]) => newEntityId(config, row, taken);
    const buildRow = (input: Record<string, string>, editingId: string | null, base: Rec | null) =>
        buildEntityRow({ config, db, rows, choices, formFields }, input, editingId, base);

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        const built = buildRow(values, editing?.id ?? null, editing);
        if (!built.row) { setErrors(built.errors); return; }
        let row = built.row;
        if (!row.id) row.id = newId(row, rows);
        const result = editing ? api.update(row) : api.add(row);
        if (result instanceof Promise) {
            // saved in the database: the server gives the record its id and may reject it (duplicates, rules …)
            setBusy(true);
            try {
                row = (await result) as Rec || row;
                const linkedParent = config.key === "students" && values.parentMode === "New Parent";
                const linkedAddress = config.key === "students" && values.addressMode === "New Address";
                if (linkedParent) await reloadCollection("parents");
                if (linkedAddress) await reloadCollection("addresses");
                if (linkedParent || linkedAddress) await reloadCollection("students");
                // A receipt cancellation re-opens the related charge. Reload it before the
                // modal closes so Student Charges and its outstanding cards change at once.
                if (config.key === "feePayments") await reloadCollection("studentCharges");
                if (["feePayments", "expensePayments", "expenses", "payroll"].includes(config.key)) {
                    await reloadCollection("accounts");
                }
            } catch (error) {
                setErrors([apiError(error)]);
                return;
            } finally {
                setBusy(false);
            }
        }
        config.afterSave?.(row, db);
        const name = api.remote ? String(row[config.primary || ""] || row.name || row.id) : row.id;
        toast.success(`${config.singular} ${editing ? "updated" : `${name} created`}`);
        setFormOpen(false);
    };

    const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            set("photo", await uploadPhotoFile(file));
        } catch (error) {
            toast.error(error instanceof Error ? error.message : apiError(error));
        }
        event.target.value = "";
    };

    return {
        formOpen, editing, values, errors, busy, dirty, formFields,
        openCreate, openEdit, close, set, save, uploadPhoto, buildRow, newId,
    };
}

export type EntityForm = ReturnType<typeof useEntityForm>;
