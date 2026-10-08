import { ChangeEvent, FormEvent, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import Icon from "../components/Icon";
import Modal from "../components/Modal";
import DeleteDialog from "../components/DeleteDialog";
import PageHead from "../components/PageHead";
import ModuleTabs from "../components/ModuleTabs";
import FilterBar, { FilterDef } from "../components/FilterBar";
import StatusBadge from "../components/StatusBadge";
import Avatar, { PersonCell } from "../components/Avatar";
import SearchSelect, { Choice } from "../components/SearchSelect";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import ImportModal, { ImportField } from "../components/ImportModal";
import { ExportFormat, exportSheet } from "../lib/spreadsheet";
import { CollectionApi, collectionApi, formatDate, nextId, Rec, SYSTEM_ACTOR, useDb } from "../lib/schoolData";
import { apiError } from "../lib/remote";
import axiosInstance from "../utils/axios";
import { EntityConfig, entityForPath, Field } from "../lib/entities";
import RecordDetails from "./RecordDetails";

const NEW_ID = "__new-";
const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const monthLabel = (v: string) => v ? new Date(`${v}-01T00:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "—";
const norm = (v: string) => v.trim().toLowerCase();

export default function EntityPage() {
    const { pathname } = useLocation();
    const config = entityForPath(pathname);
    // keyed so tabs, filters and forms reset when switching modules
    return config ? <EntityView key={config.path} config={config}/> : null;
}

function EntityView({ config }: { config: EntityConfig }) {
    const { db, version } = useDb();
    const rows = db[config.key] as unknown as Rec[];
    const api = collectionApi(config.key) as unknown as CollectionApi<Rec>;
    const statusField = config.fields.find(f => f.key === "status" && f.options);
    const [filters, setFilters] = useState<Record<string, string>>({});
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<Rec | null>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    const [initialValues, setInitialValues] = useState<Record<string, string>>({});
    const [errors, setErrors] = useState<string[]>([]);
    const [deleting, setDeleting] = useState<Rec[] | null>(null);
    const [importOpen, setImportOpen] = useState(false);
    const [viewing, setViewing] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const choices = useMemo(() => Object.fromEntries(config.fields.map(f => [f.key, f.choices ? f.choices(db) : f.options ? f.options.map(o => ({ value: o, label: o })) : null])) as Record<string, Choice[] | null>,
        [config, version]); // eslint-disable-line react-hooks/exhaustive-deps
    const label = (field: Field, value: unknown) => {
        const text = String(value ?? "");
        return field.choices ? choices[field.key]?.find(c => c.value === text)?.label ?? text : text;
    };

    /* -------------------------------- Columns -------------------------------- */
    const columns = useMemo<Column<Rec>[]>(() => {
        const cols: Column<Rec>[] = [{ key: "id", header: config.idLabel, render: r => <span className="record-id">{r.id}</span> }];
        // Keep operational tables readable: forms may contain many fields, but tables show only
        // the first six useful fields. Long notes stay in the details view unless explicitly listed.
        config.fields.filter(f => f.key !== "id" && f.key !== "status" && (f.list ?? f.type !== "textarea")).slice(0, 6).forEach(f => cols.push({
            key: f.key, header: f.label,
            value: r => f.type === "money" || f.type === "number" ? Number(r[f.key] ?? 0) : f.type === "date" || f.type === "month" ? String(r[f.key] ?? "") : label(f, r[f.key]),
            render: r => {
                const raw = r[f.key];
                if (config.person?.nameKey === f.key) return <PersonCell name={String(raw)} sub={config.person.subKey ? label(config.fields.find(x => x.key === config.person!.subKey) || f, r[config.person.subKey]) : undefined} photo={r.photo ? String(r.photo) : undefined}/>;
                if (f.type === "money") return raw === "" || raw === undefined ? "—" : money(Number(raw));
                if (f.type === "date") return formatDate(String(raw ?? ""));
                if (f.type === "textarea") { const text = String(raw ?? ""); return text ? <span className="cell-long" title={text}>{text}</span> : "—"; }
                if (f.type === "month") return monthLabel(String(raw ?? ""));
                const text = label(f, raw);
                return config.primary === f.key ? <b className="text-title">{text || "—"}</b> : text || "—";
            },
        }));
        cols.push(...(config.extraColumns?.(db) || []));
        if (statusField) cols.push({ key: "status", header: "Status", render: r => <StatusBadge value={String(r.status || "")}/> });
        // last column before the actions: the user who added or last changed the record
        cols.push({ key: "updatedBy", header: "Who", value: r => String(r.updatedBy || SYSTEM_ACTOR) });
        return cols;
    }, [config, version, choices]); // eslint-disable-line react-hooks/exhaustive-deps

    // every dropdown field with a manageable number of options becomes a one-line filter
    const filterDefs: FilterDef[] = config.fields.filter(f => f.filter !== false && choices[f.key] && choices[f.key]!.length <= 40).map(f => ({ key: f.key, label: f.label, options: choices[f.key]! }));
    const dateField = config.fields.find(f => f.key === config.dateFilter);
    const visible = useMemo(() => rows.filter(r => config.fields.every(f => !filters[f.key] || String(r[f.key]) === filters[f.key])
        && (!dateField || ((!filters.from || String(r[dateField.key] || "") >= filters.from) && (!filters.to || String(r[dateField.key] || "") <= filters.to)))), [rows, filters, config, dateField]);

    /* --------------------------------- Form ---------------------------------- */
    // generated fields (codes) are filled in by the system, never typed
    const formFields = config.fields.filter(f => !f.generated);
    const defaults = () => Object.fromEntries(formFields.map(f => [f.key, typeof f.default === "function" ? f.default(db) : f.default ?? ""]));
    const openCreate = () => { setEditing(null); setErrors([]); setValues(defaults()); setFormOpen(true); };
    const openEdit = (row: Rec) => { const current = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")])); setEditing(row); setErrors([]); setValues(current); setInitialValues(current); setFormOpen(true); };
    // when editing, the Save button stays disabled until a value differs from the saved record
    const dirty = !editing || Object.keys({ ...initialValues, ...values }).some(key => (values[key] ?? "") !== (initialValues[key] ?? ""));
    const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }));

    /** New record ids come from Numbering & References when the module has a rule, otherwise from its prefix. */
    const newId = (row: Rec, taken: Rec[]) => config.idGenerator ? config.idGenerator(row, taken.map(r => String(r.id))) : nextId(config.idPrefix || "", taken, config.idSize);

    /** Converts raw string values into a record and validates it. */
    const buildRow = (input: Record<string, string>, editingId: string | null, base: Rec | null): { row?: Rec; errors: string[] } => {
        const problems: string[] = [];
        const row: Rec = { ...(base || {}), id: "" };
        formFields.forEach(f => {
            // blank cells (e.g. in imports) fall back to the field's default
            const value = (input[f.key] ?? "").trim() || String((typeof f.default === "function" ? f.default(db) : f.default) ?? "");
            if (!value) { if (f.required) problems.push(`${f.label} is required`); row[f.key] = f.type === "number" || f.type === "money" ? (f.required ? 0 : "") : ""; return; }
            if (f.type === "number" || f.type === "money") {
                const n = Number(value);
                if (Number.isNaN(n)) problems.push(`${f.label} must be a number`);
                else if ((f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) problems.push(`${f.label} must be between ${f.min ?? "…"} and ${f.max ?? "…"}`);
                row[f.key] = n;
                return;
            }
            if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) problems.push(`${f.label} is not a valid email`);
            if (f.type === "time" && !/^\d{2}:\d{2}$/.test(value)) problems.push(`${f.label} must be HH:MM`);
            const options = choices[f.key];
            if (options) {
                // accept the stored value, the display name, or the hint (e.g. a code) — imports use names
                const match = options.find(c => norm(c.value) === norm(value) || norm(c.label) === norm(value)) || options.find(c => c.hint && norm(c.hint.split(" · ")[0]) === norm(value));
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
        if (config.idMode === "manual" && row.id !== editingId && rows.some(r => r.id === row.id)) custom.push(`${config.idLabel} ${row.id} already exists`);
        return custom.length ? { errors: custom } : { row, errors: [] };
    };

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
            try { row = (await result) as Rec || row; } catch (error) { setErrors([apiError(error)]); return; } finally { setBusy(false); }
        }
        config.afterSave?.(row, db);
        const name = api.remote ? String(row[config.primary || ""] || row.name || row.id) : row.id;
        toast.success(`${config.singular} ${editing ? "updated" : `${name} created`}`);
        setFormOpen(false);
    };

    const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) { toast.error("Choose a JPEG, PNG or WebP image up to 2 MB."); return; }
        const body = new FormData();
        body.append("photo", file);
        try {
            const response = await axiosInstance.post("/school/uploads/photo", body, { headers: { "Content-Type": "multipart/form-data" } });
            set("photo", String(response.data?.data?.url || ""));
        } catch (error) { toast.error(apiError(error)); }
        event.target.value = "";
    };

    /* -------------------------------- Delete --------------------------------- */
    const guard = deleting ? config.deleteGuard?.(deleting, db) ?? null : null;
    const confirmDelete = async (reason: string) => {
        if (!deleting || guard) return;
        const ids = new Set(deleting.map(d => d.id));
        // every table is in the database: the server keeps the reason in the activity log (Trash page)
        try { await api.removeMany([...ids], reason); } catch (error) { toast.error(apiError(error)); return; }
        config.afterDelete?.(ids, db);
        toast.success(`${config.singular} deleted`);
        if (viewing && ids.has(viewing)) setViewing(null);
        setDeleting(null);
    };

    /* -------------------------------- Import --------------------------------- */
    const importFields: ImportField[] = [
        ...(config.idMode === "auto" ? [{ key: "id", label: config.idLabel, aliases: ["id"], hint: "Leave empty to create a new record; an existing ID updates that record" }] : []),
        ...formFields.map(f => ({ key: f.key, label: f.label, required: f.required, aliases: f.aliases, options: f.options, type: f.type === "number" || f.type === "money" ? "number" as const : f.type === "date" ? "date" as const : f.type === "email" ? "email" as const : "text" as const, hint: f.choices ? `Name or code, e.g. ${choices[f.key]?.[0]?.label ?? ""}` : f.hint })),
    ];
    const sampleRows = rows.slice(0, 2).map(r => importFields.map(f => f.key === "id" ? String(r.id) : label(config.fields.find(x => x.key === f.key)!, r[f.key])));

    // exports follow the table: filters, search text, sort order and any ticked rows
    const shown = useRef<Rec[]>(visible);
    const exportAll = (format: ExportFormat) => exportSheet(format, config.title, sheetFromColumns(columns, shown.current), `${shown.current.length} of ${rows.length} records`);

    const viewingRow = viewing ? rows.find(r => r.id === viewing) : null;
    const formModal = <Modal open={formOpen} onClose={() => setFormOpen(false)} title={`${editing ? "Edit" : "Add"} ${config.singular}`} size="wide"
        footer={<><button className="btn btn-cancel" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn btn-primary" form="entity-form" disabled={!dirty || busy}>{busy ? "Saving…" : editing ? "Save Changes" : `Add ${config.singular}`}</button></>}>
        <form id="entity-form" className="form-grid clean-form" onSubmit={save} noValidate>
            {config.person && <div className="image-upload-row full">
                <div className="image-placeholder">{values.photo ? <img src={values.photo} alt=""/> : values[config.person.nameKey] ? <Avatar name={values[config.person.nameKey]} size="xl"/> : <><Icon name="plus" size={18}/>Add Image</>}</div>
                <div><label className="upload-button">Upload Image<input type="file" accept="image/png,image/jpeg" hidden onChange={uploadPhoto}/></label>{values.photo && <button type="button" className="text-button" onClick={() => set("photo", "")}>Remove</button>}<p>JPEG, PNG up to 2 MB</p></div>
            </div>}
            {errors.length > 0 && <div className="form-errors full"><Icon name="alert" size={16}/><ul>{errors.map(e => <li key={e}>{e}</li>)}</ul></div>}
            {formFields.map(field => {
                const value = values[field.key] ?? "";
                // a field can show richer choices in the form than in the table (e.g. name -- phone -- balance)
                const options = field.formChoices ? field.formChoices(db) : choices[field.key];
                const readOnly = field.key === "id" && !!editing;
                if (editing && field.lockOnEdit) {
                    // the value is fixed once saved: show it, but it cannot be changed here
                    const shown = choices[field.key]?.find(o => o.value === value)?.label ?? (field.type === "money" && value !== "" ? money(Number(value)) : value);
                    const firstLocked = formFields.find(f => f.lockOnEdit)?.key === field.key;
                    return <label key={field.key} className={`field ${field.full ? "full" : ""}`}>
                        <span>{field.label}</span>
                        <input readOnly disabled value={String(shown || "—")}/>
                        {firstLocked && <small className="field-hint">{field.lockOnEdit}</small>}
                    </label>;
                }
                return <label key={field.key} className={`field ${field.full ? "full" : ""}`}>
                    <span>{field.label}{field.required && <i> *</i>}</span>
                    {options
                        ? options.length > 12
                            ? <SearchSelect value={value} onChange={v => set(field.key, v)} choices={options} placeholder={`Select ${field.label.toLowerCase()}`}/>
                            : <select value={value} onChange={e => set(field.key, e.target.value)}><option value="">Select</option>{options.map(o => <option key={o.value} value={o.value}>{o.pick || o.label}</option>)}</select>
                        : field.type === "textarea"
                            ? <textarea rows={3} value={value} onChange={e => set(field.key, e.target.value)} placeholder={field.placeholder}/>
                            : <input readOnly={readOnly} type={field.type === "money" ? "number" : field.type && ["date", "month", "time", "email", "number"].includes(field.type) ? field.type : "text"} step={field.type === "money" ? "0.01" : undefined} min={field.min} max={field.max} placeholder={field.placeholder} value={value} onChange={e => set(field.key, e.target.value)}/>}
                    {field.hint && !options && <small className="field-hint">{field.hint}</small>}
                </label>;
            })}
        </form>
    </Modal>;

    if (config.hasDetails && viewingRow) return <>
        <RecordDetails entity={config.key} row={viewingRow} onBack={() => setViewing(null)} onEdit={() => openEdit(viewingRow)}/>
        {formModal}
    </>;

    return <>
        <PageHead title={config.title} description={config.description} onExport={exportAll} onRefresh={() => setFilters({})}>
            <button className="btn btn-secondary" onClick={() => setImportOpen(true)}><Icon name="upload" size={16}/> Import</button>
            <button className="btn btn-primary" onClick={openCreate}><Icon name="plus" size={16}/> Add {config.singular}</button>
        </PageHead>
        <ModuleTabs group={config.group}/>
        <DataTable
            rows={visible}
            columns={columns}
            title={config.title}
            searchPlaceholder="Search"
            viewRef={shown}
            filters={<FilterBar filters={filterDefs} values={filters} onChange={setFilters} dateLabel={dateField?.label}/>}
            actions={row => <>
                {config.hasDetails && <button title="View" onClick={() => setViewing(row.id)}><Icon name="eye" size={14}/></button>}
                <button title="Edit" onClick={() => openEdit(row)}><Icon name="edit" size={14}/></button>
                <button className="danger" title="Delete" onClick={() => setDeleting([row])}><Icon name="delete" size={14}/></button>
            </>}
            bulkActions={(selected, clear) => <>
                {statusField && <select className="bulk-status" value="" onChange={e => { if (!e.target.value) return; const value = e.target.value; Promise.resolve(api.upsertMany(selected.map(r => ({ ...r, status: value })))).then(() => { toast.success(`${selected.length} records set to ${value}`); clear(); }, error => toast.error(apiError(error))); }}><option value="">Change status…</option>{statusField.options!.map(o => <option key={o}>{o}</option>)}</select>}
            </>}
        />
        {formModal}
        <ImportModal<Rec> open={importOpen} onClose={() => setImportOpen(false)} title={config.title} fields={importFields}
            existingIds={new Set(rows.map(r => r.id))}
            build={(input, line) => {
                const existing = input.id ? rows.find(r => r.id === input.id) || null : null;
                const built = buildRow(input, existing?.id ?? null, existing);
                if (!built.row) return built;
                return { row: built.row.id ? built.row : { ...built.row, id: `${NEW_ID}${line}` }, errors: [] };
            }}
            onImport={items => {
                const assigned: Rec[] = [];
                items.forEach(item => assigned.push(item.id.startsWith(NEW_ID) ? { ...item, id: newId(item, [...rows, ...assigned]) } : item));
                const result = api.upsertMany(assigned);
                if (result instanceof Promise) return result.then(counts => { if (config.afterSave) assigned.forEach(row => config.afterSave!(row, db)); return counts; }, error => { throw new Error(apiError(error)); });
                if (config.afterSave) assigned.forEach(row => config.afterSave!(row, db));
                return result;
            }}
            sampleRows={sampleRows}/>
<DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Delete ${config.singular}`} blocked={guard}
            message={`Are you sure you want to delete this record? ${deleting ? config.deleteNote?.(deleting, db) || "" : ""}`} onDelete={confirmDelete}/>
    </>;
}
