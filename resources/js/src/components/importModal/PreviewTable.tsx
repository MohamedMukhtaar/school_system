import type { ImportField, Parsed } from "./types";

type Props<T> = { rows: Parsed<T>[]; fields: ImportField[]; mode: "update" | "skip" };

/** Preview of the parsed rows with their status. */
export default function PreviewTable<T>({ rows, fields, mode }: Props<T>) {
    return <div className="import-preview table-wrap">
        <table>
            <thead><tr><th>Row</th><th>Status</th>{fields.map(f => <th key={f.key}>{f.label}</th>)}</tr></thead>
            <tbody>
                {rows.map(p => <tr key={p.line} className={p.errors.length ? "has-error" : ""}>
                    <td>{p.line}</td>
                    <td>{p.errors.length
                        ? <span className="import-status bad" title={p.errors.join("\n")}>{p.errors[0]}{p.errors.length > 1 && ` (+${p.errors.length - 1})`}</span>
                        : <span className={`import-status ${p.exists ? "warn" : "ok"}`}>{p.exists ? (mode === "update" ? "Will update" : "Will skip") : "New"}</span>}</td>
                    {fields.map(f => <td key={f.key}>{p.values[f.key] || <em>—</em>}</td>)}
                </tr>)}
                {!rows.length && <tr><td colSpan={fields.length + 2} className="dt-empty"><b>No rows with errors.</b></td></tr>}
            </tbody>
        </table>
    </div>;
}
