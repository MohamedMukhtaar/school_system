import { DragEvent, RefObject } from "react";
import Icon from "../Icon";
import { exportCsv, exportXlsx } from "../../lib/spreadsheet";
import type { ImportField } from "./types";

type Props = {
    title: string;
    fields: ImportField[];
    sampleRows: string[][];
    dragging: boolean;
    setDragging: (value: boolean) => void;
    loading: boolean;
    input: RefObject<HTMLInputElement>;
    onFile: (file?: File) => void;
};

/** Step 1: choose or drop the file, download the template. */
export default function UploadStep({ title, fields, sampleRows, dragging, setDragging, loading, input, onFile }: Props) {
    const templateName = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-import-template`;
    const template = { headers: fields.map(f => f.label), rows: sampleRows };
    const drop = (event: DragEvent) => { event.preventDefault(); setDragging(false); onFile(event.dataTransfer.files[0]); };

    return <div className="import-step">
        <div
            className={`import-dropzone ${dragging ? "is-dragging" : ""}`}
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
            onClick={() => input.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={e => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        >
            <span><Icon name={loading ? "refresh" : "upload"} size={24}/></span>
            <b>{loading ? "Reading file…" : "Drag & drop your file here, or click to browse"}</b>
            <small>.xlsx or .csv · first row must be the column headers</small>
            <input ref={input} type="file" accept=".xlsx,.csv" hidden onChange={e => onFile(e.target.files?.[0])}/>
        </div>
        <p className="import-help">Need the format? Download the template: <button type="button" className="text-button" onClick={() => exportXlsx(templateName, template, title)}>Excel (.xlsx)</button> or <button type="button" className="text-button" onClick={() => exportCsv(templateName, template)}>CSV</button></p>
        <dl className="import-fields">
            <div><dt>Required columns</dt><dd>{fields.filter(f => f.required).map(f => f.label).join(", ") || "None"}</dd></div>
            <div><dt>Optional columns</dt><dd>{fields.filter(f => !f.required).map(f => f.label).join(", ") || "None"}</dd></div>
        </dl>
    </div>;
}
