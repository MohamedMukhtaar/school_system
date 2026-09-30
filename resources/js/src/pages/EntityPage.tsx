import { ChangeEvent, FormEvent, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import Icon from "../components/Icon";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import ModuleTabs from "../components/ModuleTabs";
import StatusBadge from "../components/StatusBadge";
import Avatar, { PersonCell } from "../components/Avatar";
import SearchSelect, { Choice } from "../components/SearchSelect";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import ImportModal, { ImportField } from "../components/ImportModal";
import { KpiRow } from "../components/Charts";
import { exportSheet } from "../lib/spreadsheet";
import { CollectionApi, collectionApi, formatDate, nextId, Rec, useDb } from "../lib/schoolData";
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

/** Resizes an uploaded photo so it fits comfortably in local storage. */
const readPhoto = (file: File) => new Promise<string>((resolve, reject) => {
    if (!/^image\//.test(file.type) || file.size > 2 * 1024 * 1024) { reject(new Error("Choose a JPEG or PNG image up to 2 MB.")); return; }
    const reader = new FileReader();
    reader.onload = () => {
        const img = new Image();
        img.onload = () => {
            const size = 160, canvas = document.createElement("canvas");
            const scale = Math.max(size / img.width, size / img.height);
            canvas.width = canvas.height = size;
            canvas.getContext("2d")!.drawImage(img, (size - img.width * scale) / 2, (size - img.height * scale) / 2, img.width * scale, img.height * scale);
            resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = () => reject(new Error("The image could not be read."));
        img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
});

function EntityView({ config }: { config: EntityConfig }) {
    const { db, version } = useDb();
    const rows = db[config.key] as unknown as Rec[];
    const api = collectionApi(config.key) as unknown as CollectionApi<Rec>;
    const statusField = config.fields.find(f => f.key === "status" && f.options);
    const [statusTab, setStatusTab] = useState("All");
    const [filters, setFilters] = useState<Record<string, string>>({});
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<Rec | null>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    const [errors, setErrors] = useState<string[]>([]);
    const [deleting, setDeleting] = useState<Rec[] | null>(null);
    const [importOpen, setImportOpen] = useState(false);
    const [viewing, setViewing] = useState<string | null>(null);

    const choices = useMemo(() => Object.fromEntries(config.fields.map(f => [f.key, f.choices ? f.choices(db) : f.options ? f.options.map(o => ({ value: o, label: o })) : null])) as Record<string, Choice[] | null>,
        [config, version]); // eslint-disable-line react-hooks/exhaustive-deps
    const label = (field: Field, value: unknown) => {
        const text = String(value ?? "");
        return field.choices ? choices[field.key]?.find(c => c.value === text)?.label ?? text : text;
    };

    /* -------------------------------- Columns -------------------------------- */
    const columns = useMemo<Column<Rec>[]>(() => {
        const cols: Column<Rec>[] = [{ key: "id", header: config.idLabel, render: r => <span className="record-id">{r.id}</span> }];
        config.fields.filter(f => f.key !== "id" && f.key !== "status" && (f.list ?? f.type !== "textarea")).forEach(f => cols.push({
            key: f.key, header: f.label,
            value: r => f.type === "money" || f.type === "number" ? Number(r[f.key] ?? 0) : f.type === "date" || f.type === "month" ? String(r[f.key] ?? "") : label(f, r[f.key]),
            render: r => {
                const raw = r[f.key];
                if (config.person?.nameKey === f.key) return <PersonCell name={String(raw)} sub={config.person.subKey ? label(config.fields.find(x => x.key === config.person!.subKey) || f, r[config.person.subKey]) : undefined} photo={r.photo ? String(r.photo) : undefined}/>;
                if (f.type === "money") return raw === "" || raw === undefined ? "—" : money(Number(raw));
                if (f.type === "date") return formatDate(String(raw ?? ""));
                if (f.type === "month") return monthLabel(String(raw ?? ""));
                const text = label(f, raw);
                return config.primary === f.key ? <b className="text-title">{text || "—"}</b> : text || "—";
            },
        }));
        cols.push(...(config.extraColumns?.(db) || []));
        if (statusField) cols.push({ key: "status", header: "Status", render: r => <StatusBadge value={String(r.status || "")}/> });
        return cols;
    }, [config, version, choices]); // eslint-disable-line react-hooks/exhaustive-deps

    const visible = useMemo(() => rows.filter(r => (statusTab === "All" || r.status === statusTab) && config.fields.every(f => !filters[f.key] || String(r[f.key]) === filters[f.key])), [rows, statusTab, filters, config]);
    const counts = statusField ? Object.fromEntries(statusField.options!.map(o => [o, rows.filter(r => r.status === o).length])) : {};

    /* --------------------------------- Form ---------------------------------- */
    const formFields = config.fields;
    const defaults = () => Object.fromEntries(formFields.map(f => [f.key, typeof f.default === "function" ? f.default(db) : f.default ?? ""]));
    const openCreate = () => { setEditing(null); setErrors([]); setValues(defaults()); setFormOpen(true); };
    const openEdit = (row: Rec) => { setEditing(row); setErrors([]); setValues(Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")]))); setFormOpen(true); };
    const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }));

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

    const save = (event: FormEvent) => {
        event.preventDefault();
        const built = buildRow(values, editing?.id ?? null, editing);
        if (!built.row) { setErrors(built.errors); return; }
        const row = built.row;
        if (!row.id) row.id = nextId(config.idPrefix || "", rows, config.idSize);
        if (editing) api.update(row); else api.add(row);
        config.afterSave?.(row, db);
        toast.success(`${config.singular} ${editing ? "updated" : `${row.id} created`}`);
        setFormOpen(false);
    };

    const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try { set("photo", await readPhoto(file)); } catch (error) { toast.error(error instanceof Error ? error.message : "Upload failed"); }
        event.target.value = "";
    };

    /* -------------------------------- Delete --------------------------------- */
    const guard = deleting ? config.deleteGuard?.(deleting, db) ?? null : null;
    const confirmDelete = () => {
        if (!deleting || guard) return;
        const ids = new Set(deleting.map(d => d.id));
        api.removeMany([...ids]);
        config.afterDelete?.(ids, db);
        toast.success(`${ids.size} record${ids.size === 1 ? "" : "s"} deleted`);
        if (viewing && ids.has(viewing)) setViewing(null);
        setDeleting(null);
    };

    /* -------------------------------- Import --------------------------------- */
    const importFields: ImportField[] = [
        ...(config.idMode === "auto" ? [{ key: "id", label: config.idLabel, aliases: ["id"], hint: "Leave empty to create a new record; an existing ID updates that record" }] : []),
        ...formFields.map(f => ({ key: f.key, label: f.label, required: f.required, aliases: f.aliases, options: f.options, type: f.type === "number" || f.type === "money" ? "number" as const : f.type === "date" ? "date" as const : f.type === "email" ? "email" as const : "text" as const, hint: f.choices ? `Name or code, e.g. ${choices[f.key]?.[0]?.label ?? ""}` : f.hint })),
    ];
    const sampleRows = rows.slice(0, 2).map(r => importFields.map(f => f.key === "id" ? String(r.id) : label(config.fields.find(x => x.key === f.key)!, r[f.key])));

    const exportAll = (format: "pdf" | "xlsx") => exportSheet(format, config.title, sheetFromColumns(columns.filter(c => c.key !== "photo"), visible));

    const viewingRow = viewing ? rows.find(r => r.id === viewing) : null;
    const formModal = <Modal open={formOpen} onClose={() => setFormOpen(false)} title={`${editing ? "Edit" : "Add"} ${config.singular}`} size="wide"
        footer={<><button className="btn btn-cancel" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn btn-primary" form="entity-form">{editing ? "Save Changes" : `Add ${config.singular}`}</button></>}>
        <form id="entity-form" className="form-grid clean-form" onSubmit={save} noValidate>
            {config.person && <div className="image-upload-row full">
                <div className="image-placeholder">{values.photo ? <img src={values.photo} alt=""/> : values[config.person.nameKey] ? <Avatar name={values[config.person.nameKey]} size="xl"/> : <><Icon name="plus" size={18}/>Add Image</>}</div>
                <div><label className="upload-button">Upload Image<input type="file" accept="image/png,image/jpeg" hidden onChange={uploadPhoto}/></label>{values.photo && <button type="button" className="text-button" onClick={() => set("photo", "")}>Remove</button>}<p>JPEG, PNG up to 2 MB</p></div>
            </div>}
            {errors.length > 0 && <div className="form-errors full"><Icon name="alert" size={16}/><ul>{errors.map(e => <li key={e}>{e}</li>)}</ul></div>}
            {formFields.map(field => {
                const value = values[field.key] ?? "";
                const options = choices[field.key];
                const readOnly = field.key === "id" && !!editing;
                return <label key={field.key} className={`field ${field.full ? "full" : ""}`}>
                    <span>{field.label}{field.required && <i> *</i>}</span>
                    {options
                        ? options.length > 12
                            ? <SearchSelect value={value} onChange={v => set(field.key, v)} choices={options} placeholder={`Select ${field.label.toLowerCase()}`}/>
                            : <select value={value} onChange={e => set(field.key, e.target.value)}><option value="">Select</option>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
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
        <PageHead title={config.title} description={config.description} onPdf={() => exportAll("pdf")} onExcel={() => exportAll("xlsx")} onRefresh={() => { setStatusTab("All"); setFilters({}); }}>
            <button className="btn btn-secondary" onClick={() => setImportOpen(true)}><Icon name="upload" size={16}/> Import</button>
            <button className="btn btn-primary" onClick={openCreate}><Icon name="plus" size={16}/> Add {config.singular}</button>
        </PageHead>
        <ModuleTabs group={config.group}/>
        {config.kpis && <KpiRow items={config.kpis(rows, db)}/>}
        {statusField && <div className="status-tabs">{["All", ...statusField.options!].map(item => <button key={item} className={statusTab === item ? "active" : ""} onClick={() => setStatusTab(item)}>{item === "All" ? "All" : item}<span>{item === "All" ? rows.length : counts[item]}</span></button>)}</div>}
        <DataTable
            rows={visible}
            columns={columns}
            title={config.title}
            searchPlaceholder="Search"
            filters={config.fields.filter(f => f.filter && f.key !== "status").map(f => <select key={f.key} value={filters[f.key] || ""} onChange={e => setFilters({ ...filters, [f.key]: e.target.value })}><option value="">{f.label}</option>{choices[f.key]?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>)}
            actions={row => <>
                {config.hasDetails && <button title="View" onClick={() => setViewing(row.id)}><Icon name="eye" size={14}/></button>}
                <button title="Edit" onClick={() => openEdit(row)}><Icon name="edit" size={14}/></button>
                <button className="danger" title="Delete" onClick={() => setDeleting([row])}><Icon name="delete" size={14}/></button>
            </>}
            bulkActions={(selected, clear) => <>
                {statusField && <select className="bulk-status" value="" onChange={e => { if (!e.target.value) return; api.upsertMany(selected.map(r => ({ ...r, status: e.target.value }))); toast.success(`${selected.length} records set to ${e.target.value}`); clear(); }}><option value="">Change status…</option>{statusField.options!.map(o => <option key={o}>{o}</option>)}</select>}
                <button className="btn btn-danger compact" onClick={() => setDeleting(selected)}><Icon name="delete" size={13}/> Delete</button>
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
                items.forEach(item => assigned.push(item.id.startsWith(NEW_ID) ? { ...item, id: nextId(config.idPrefix || "", [...rows, ...assigned], config.idSize) } : item));
                const result = api.upsertMany(assigned);
                if (config.afterSave) assigned.forEach(row => config.afterSave!(row, db));
                return result;
            }}
            sampleRows={sampleRows}/>
        <Modal variant="confirm" open={!!deleting} onClose={() => setDeleting(null)} title={`Delete ${deleting && deleting.length > 1 ? `${deleting.length} records` : config.singular}`}
            subtitle={guard || `Are you sure you want to delete ${deleting && deleting.length > 1 ? "these records" : "this record"}? ${deleting ? config.deleteNote?.(deleting, db) || "" : ""}`}
            footer={<><button className="btn btn-cancel" onClick={() => setDeleting(null)}>{guard ? "Close" : "Cancel"}</button>{!guard && <button className="btn btn-delete-confirm" onClick={confirmDelete}>Yes Delete</button>}</>}><></></Modal>
    </>;
}
