import Icon from "../Icon";
import PreviewTable from "./PreviewTable";
import type { ImportField, Parsed } from "./types";

type Props<T> = {
    parsed: Parsed<T>[];
    valid: Parsed<T>[];
    invalid: Parsed<T>[];
    existing: Parsed<T>[];
    missing: string[];
    ignored: string[];
    mode: "update" | "skip";
    setMode: (mode: "update" | "skip") => void;
    onlyErrors: boolean;
    setOnlyErrors: (value: boolean) => void;
    previewRows: Parsed<T>[];
    previewFields: ImportField[];
};

/** Step 2: summary, warnings and preview of the parsed file. */
export default function ReviewStep<T>(props: Props<T>) {
    const { parsed, valid, invalid, existing, missing, ignored, mode, setMode, onlyErrors, setOnlyErrors, previewRows, previewFields } = props;
    return <div className="import-step">
        {missing.length > 0 && <div className="import-alert error">
            <Icon name="alert" size={16}/>
            <div><b>Required columns are missing</b><p>{missing.join(", ")}. Add these headers to the file and upload it again.</p></div>
        </div>}
        <div className="import-summary">
            <div><small>Rows in file</small><b>{parsed.length}</b></div>
            <div className="ok"><small>Ready to import</small><b>{valid.length}</b></div>
            <div className="bad"><small>With errors</small><b>{invalid.length}</b></div>
            <div className="warn"><small>Already exist</small><b>{existing.length}</b></div>
        </div>
        {ignored.length > 0 && <div className="import-alert">
            <Icon name="alert" size={16}/>
            <div><b>Ignored columns</b><p>{ignored.join(", ")} did not match any field and will not be imported.</p></div>
        </div>}
        {existing.length > 0 && <div className="import-mode">
            <span>When a record ID already exists:</span>
            <label><input type="radio" checked={mode === "update"} onChange={() => setMode("update")}/> Update existing record</label>
            <label><input type="radio" checked={mode === "skip"} onChange={() => setMode("skip")}/> Skip it</label>
        </div>}
        <div className="import-preview-head">
            <b>Preview</b>
            <label><input type="checkbox" checked={onlyErrors} onChange={e => setOnlyErrors(e.target.checked)}/> Show only rows with errors</label>
        </div>
        <PreviewTable rows={previewRows} fields={previewFields} mode={mode}/>
    </div>;
}
