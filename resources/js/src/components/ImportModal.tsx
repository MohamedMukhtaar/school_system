import { DragEvent, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "./Icon";
import Modal from "./Modal";
import { exportCsv, exportXlsx, readSpreadsheet } from "../lib/spreadsheet";

export type ImportField = {
    key: string;
    label: string;
    required?: boolean;
    aliases?: string[];
    /** Allowed values (matched case-insensitively and normalised to this spelling). */
    options?: string[];
    type?: "text" | "number" | "date" | "email";
    min?: number;
    max?: number;
    hint?: string;
};

type Parsed<T> = { line: number; values: Record<string, string>; row?: T; errors: string[]; exists: boolean };

type Props<T extends { id: string }> = {
    open: boolean;
    onClose: () => void;
    title: string;
    fields: ImportField[];
    existingIds: Set<string>;
    /** Entity-specific conversion. Receives normalised values keyed by field.key. */
    build: (values: Record<string, string>, line: number) => { row?: T; errors: string[] };
    onImport: (rows: T[]) => { created: number; updated: number };
    sampleRows?: string[][];
};

const normalise = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

const toIsoDate = (value: string) => {
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(value)) { const [y, m, d] = value.split("-"); return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`; }
    const match = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (match) {
        // treat as day/month/year unless the first part can only be a month
        const [, a, b, y] = match;
        const [day, month] = Number(a) > 12 ? [a, b] : Number(b) > 12 ? [b, a] : [a, b];
        return `${y}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export default function ImportModal<T extends { id: string }>({ open, onClose, title, fields, existingIds, build, onImport, sampleRows = [] }: Props<T>) {
    const [fileName, setFileName] = useState("");
    const [parsed, setParsed] = useState<Parsed<T>[] | null>(null);
    const [ignored, setIgnored] = useState<string[]>([]);
    const [missing, setMissing] = useState<string[]>([]);
    const [mode, setMode] = useState<"update" | "skip">("update");
    const [dragging, setDragging] = useState(false);
    const [loading, setLoading] = useState(false);
    const [onlyErrors, setOnlyErrors] = useState(false);
    const input = useRef<HTMLInputElement>(null);

    const reset = () => { setParsed(null); setFileName(""); setIgnored([]); setMissing([]); setOnlyErrors(false); if (input.current) input.current.value = ""; };
    const close = () => { reset(); onClose(); };
    const templateName = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-import-template`;
    const template = { headers: fields.map(f => f.label), rows: sampleRows };

    const handleFile = async (file?: File) => {
        if (!file) return;
        if (!/\.(csv|xlsx)$/i.test(file.name)) { toast.error("Please choose a .xlsx or .csv file."); return; }
        setLoading(true);
        try {
            const { headers, rows } = await readSpreadsheet(file);
            const mapping: Record<string, ImportField> = {};
            const unknown: string[] = [];
            headers.forEach(header => {
                const field = fields.find(f => [f.label, f.key, ...(f.aliases || [])].some(name => normalise(name) === normalise(header)));
                if (field) mapping[header] = field; else if (header) unknown.push(header);
            });
            const mapped = new Set(Object.values(mapping).map(f => f.key));
            const missingRequired = fields.filter(f => f.required && !mapped.has(f.key)).map(f => f.label);
            const seen = new Set<string>();
            const result = rows.map((raw, index): Parsed<T> => {
                const line = index + 2;
                const values: Record<string, string> = {};
                const errors: string[] = [];
                Object.entries(raw).forEach(([header, value]) => { const field = mapping[header]; if (field) values[field.key] = value; });
                fields.forEach(field => {
                    const value = (values[field.key] ?? "").trim();
                    if (!value) { if (field.required) errors.push(`${field.label} is required`); values[field.key] = ""; return; }
                    if (field.options) {
                        const option = field.options.find(o => normalise(o) === normalise(value));
                        if (option) values[field.key] = option; else errors.push(`${field.label} "${value}" is not valid`);
                    } else if (field.type === "number") {
                        const number = Number(value);
                        if (Number.isNaN(number)) errors.push(`${field.label} must be a number`);
                        else if ((field.min !== undefined && number < field.min) || (field.max !== undefined && number > field.max)) errors.push(`${field.label} must be between ${field.min ?? "-∞"} and ${field.max ?? "∞"}`);
                        else values[field.key] = String(number);
                    } else if (field.type === "date") {
                        const iso = toIsoDate(value);
                        if (iso) values[field.key] = iso; else errors.push(`${field.label} "${value}" is not a valid date`);
                    } else if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors.push(`${field.label} is not a valid email`);
                    else values[field.key] = value;
                });
                const built: { row?: T; errors: string[] } = errors.length ? { errors: [] } : build(values, line);
                errors.push(...built.errors);
                const row = errors.length ? undefined : built.row;
                if (row && seen.has(row.id)) errors.push(`Duplicate ID ${row.id} in this file`);
                if (row) seen.add(row.id);
                return { line, values, row: errors.length ? undefined : row, errors, exists: !!row && existingIds.has(row.id) };
            });
            setFileName(file.name);
            setIgnored(unknown);
            setMissing(missingRequired);
            setParsed(result);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "The file could not be read.");
        } finally {
            setLoading(false);
        }
    };

    const valid = parsed?.filter(p => p.row) || [];
    const invalid = parsed?.filter(p => !p.row) || [];
    const existing = valid.filter(p => p.exists);
    const toImport = mode === "update" ? valid : valid.filter(p => !p.exists);
    const previewRows = useMemo(() => (parsed || []).filter(p => !onlyErrors || p.errors.length).slice(0, 200), [parsed, onlyErrors]);
    const previewFields = fields.slice(0, 6);

    const commit = () => {
        const { created, updated } = onImport(toImport.map(p => p.row!));
        toast.success(`Import complete: ${created} created, ${updated} updated${invalid.length ? `, ${invalid.length} skipped with errors` : ""}.`);
        close();
    };

    const drop = (event: DragEvent) => { event.preventDefault(); setDragging(false); handleFile(event.dataTransfer.files[0]); };

    return <Modal open={open} onClose={close} size="wide" title={`Import ${title}`} subtitle={parsed ? `${fileName} · ${parsed.length} rows read` : "Upload an Excel (.xlsx) or CSV file"}
        footer={parsed
            ? <><button className="btn btn-cancel" onClick={reset}>Choose Another File</button><button className="btn btn-primary" disabled={!toImport.length || missing.length > 0} onClick={commit}><Icon name="upload" size={15}/> Import {toImport.length} Record{toImport.length === 1 ? "" : "s"}</button></>
            : <button className="btn btn-cancel" onClick={close}>Cancel</button>}>
        {!parsed ? <div className="import-step">
            <div className={`import-dropzone ${dragging ? "is-dragging" : ""}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop} onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={e => (e.key === "Enter" || e.key === " ") && input.current?.click()}>
                <span><Icon name={loading ? "refresh" : "upload"} size={24}/></span>
                <b>{loading ? "Reading file…" : "Drag & drop your file here, or click to browse"}</b>
                <small>Supported formats: .xlsx, .csv — first row must contain column headers</small>
                <input ref={input} type="file" accept=".xlsx,.csv" hidden onChange={e => handleFile(e.target.files?.[0])}/>
            </div>
            <div className="import-template">
                <div><b>Need the right format?</b><p>Download the template, fill in your records, then upload it here.</p></div>
                <div><button className="btn btn-light" onClick={() => exportXlsx(templateName, template, title)}><Icon name="file" size={15}/> Template .xlsx</button><button className="btn btn-light" onClick={() => exportCsv(templateName, template)}><Icon name="file" size={15}/> Template .csv</button></div>
            </div>
            <div className="import-columns">
                <h4>Columns</h4>
                <div>{fields.map(field => <span key={field.key} className={field.required ? "required" : ""} title={field.hint || (field.options ? `Allowed: ${field.options.join(", ")}` : undefined)}>{field.label}{field.required && <i>*</i>}{field.options && field.options.length <= 4 && <small>{field.options.join(" / ")}</small>}{field.type === "date" && <small>YYYY-MM-DD</small>}</span>)}</div>
                <p><i>*</i> required. Rows with an existing ID can update the saved record.</p>
            </div>
        </div> : <div className="import-step">
            {missing.length > 0 && <div className="import-alert error"><Icon name="alert" size={16}/><div><b>Required columns are missing</b><p>{missing.join(", ")}. Add these headers to the file and upload it again.</p></div></div>}
            <div className="import-summary">
                <div><small>Rows in file</small><b>{parsed.length}</b></div>
                <div className="ok"><small>Ready to import</small><b>{valid.length}</b></div>
                <div className="bad"><small>With errors</small><b>{invalid.length}</b></div>
                <div className="warn"><small>Already exist</small><b>{existing.length}</b></div>
            </div>
            {ignored.length > 0 && <div className="import-alert"><Icon name="alert" size={16}/><div><b>Ignored columns</b><p>{ignored.join(", ")} did not match any field and will not be imported.</p></div></div>}
            {existing.length > 0 && <div className="import-mode">
                <span>When a record ID already exists:</span>
                <label><input type="radio" checked={mode === "update"} onChange={() => setMode("update")}/> Update existing record</label>
                <label><input type="radio" checked={mode === "skip"} onChange={() => setMode("skip")}/> Skip it</label>
            </div>}
            <div className="import-preview-head"><b>Preview</b><label><input type="checkbox" checked={onlyErrors} onChange={e => setOnlyErrors(e.target.checked)}/> Show only rows with errors</label></div>
            <div className="import-preview table-wrap">
                <table><thead><tr><th>Row</th><th>Status</th>{previewFields.map(f => <th key={f.key}>{f.label}</th>)}</tr></thead>
                    <tbody>{previewRows.map(p => <tr key={p.line} className={p.errors.length ? "has-error" : ""}>
                        <td>{p.line}</td>
                        <td>{p.errors.length ? <span className="import-status bad" title={p.errors.join("\n")}>{p.errors[0]}{p.errors.length > 1 && ` (+${p.errors.length - 1})`}</span> : <span className={`import-status ${p.exists ? "warn" : "ok"}`}>{p.exists ? (mode === "update" ? "Will update" : "Will skip") : "New"}</span>}</td>
                        {previewFields.map(f => <td key={f.key}>{p.values[f.key] || <em>—</em>}</td>)}
                    </tr>)}
                    {!previewRows.length && <tr><td colSpan={previewFields.length + 2} className="dt-empty"><b>No rows with errors.</b></td></tr>}</tbody>
                </table>
            </div>
        </div>}
    </Modal>;
}
