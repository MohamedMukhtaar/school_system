import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../Icon";
import Modal from "../Modal";
import { readSpreadsheet } from "../../lib/spreadsheet";
import { mapHeaders, parseRows } from "./parse";
import ReviewStep from "./ReviewStep";
import UploadStep from "./UploadStep";
import type { ImportModalProps, Parsed } from "./types";

export default function ImportModal<T extends { id: string }>({ open, onClose, title, fields, existingIds, build, onImport, sampleRows = [] }: ImportModalProps<T>) {
    const [fileName, setFileName] = useState("");
    const [parsed, setParsed] = useState<Parsed<T>[] | null>(null);
    const [ignored, setIgnored] = useState<string[]>([]);
    const [missing, setMissing] = useState<string[]>([]);
    const [mode, setMode] = useState<"update" | "skip">("update");
    const [dragging, setDragging] = useState(false);
    const [loading, setLoading] = useState(false);
    const [onlyErrors, setOnlyErrors] = useState(false);
    const input = useRef<HTMLInputElement>(null);

    const reset = () => {
        setParsed(null);
        setFileName("");
        setIgnored([]);
        setMissing([]);
        setOnlyErrors(false);
        if (input.current) input.current.value = "";
    };
    const close = () => { reset(); onClose(); };

    const handleFile = async (file?: File) => {
        if (!file) return;
        if (!/\.(csv|xlsx)$/i.test(file.name)) { toast.error("Please choose a .xlsx or .csv file."); return; }
        setLoading(true);
        try {
            const { headers, rows } = await readSpreadsheet(file);
            const { mapping, unknown, missingRequired } = mapHeaders(headers, fields);
            const result = parseRows(rows, mapping, fields, build, existingIds);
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

    const [busy, setBusy] = useState(false);
    const commit = async () => {
        let result: { created: number; updated: number };
        setBusy(true);
        try { result = await onImport(toImport.map(p => p.row!)); }
        catch (error) {
            toast.error((error as { message?: string })?.message || "Import stopped: the server rejected a row.");
            setBusy(false);
            return;
        }
        setBusy(false);
        const { created, updated } = result;
        toast.success(`Import complete: ${created} created, ${updated} updated${invalid.length ? `, ${invalid.length} skipped with errors` : ""}.`);
        close();
    };

    const footer = parsed
        ? <>
            <button className="btn btn-cancel" onClick={reset}>Choose Another File</button>
            <button className="btn btn-primary" disabled={busy || !toImport.length || missing.length > 0} onClick={commit}><Icon name="upload" size={15}/> Import {toImport.length} Record{toImport.length === 1 ? "" : "s"}</button>
        </>
        : <button className="btn btn-cancel" onClick={close}>Cancel</button>;

    return <Modal open={open} onClose={close} size="wide" title={`Import ${title}`} subtitle={parsed ? `${fileName} · ${parsed.length} rows read` : undefined} footer={footer}>
        {!parsed
            ? <UploadStep title={title} fields={fields} sampleRows={sampleRows} dragging={dragging} setDragging={setDragging} loading={loading} input={input} onFile={handleFile}/>
            : <ReviewStep parsed={parsed} valid={valid} invalid={invalid} existing={existing} missing={missing} ignored={ignored}
                mode={mode} setMode={setMode} onlyErrors={onlyErrors} setOnlyErrors={setOnlyErrors} previewRows={previewRows} previewFields={previewFields}/>}
    </Modal>;
}
