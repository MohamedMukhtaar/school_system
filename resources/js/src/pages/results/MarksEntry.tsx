/* Marks Entry tab: one subject's marks for the whole class, saved in one request. */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import { settle } from "../../lib/remote";
import { pct } from "../../lib/analytics";
import { exportXlsx, fileStamp } from "../../lib/spreadsheet";
import { collectionApi, GradeBand, gradeFor, Result } from "../../lib/schoolData";
import { gradeClass, Selection } from "./shared";

type Props = Selection & {
    subject: string; results: Result[]; grades: GradeBand[];
    draft: Record<string, string>; setDraft: (draft: Record<string, string>) => void;
    onUpload: () => void;
};

/** Marks typed for each student (seeded from the saved marks when the exam, class or subject changes). */
export function useMarksDraft({ exam, cls, roster, subject, results }: Pick<Props, "exam" | "cls" | "roster" | "subject" | "results">) {
    const [draft, setDraft] = useState<Record<string, string>>({});
    const key = `${exam?.id}|${cls?.id}|${subject}`;
    useEffect(() => {
        setDraft(Object.fromEntries(roster.map(s => [s.id, String(results.find(r => r.examId === exam?.id && r.studentId === s.id && r.subject === subject)?.marks ?? "")])));
        // re-seed only when the selection changes, not after every save
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, roster.length, results.length === 0]);
    return [draft, setDraft] as const;
}

export default function MarksEntry({ exam, cls, roster, subject, results, grades, draft, setDraft, onUpload }: Props) {
    const resultsApi = collectionApi("results");
    const max = exam?.maxMarks || 100;
    const isBad = (value: string | undefined) => value !== "" && value !== undefined && (Number.isNaN(Number(value)) || Number(value) < 0 || Number(value) > max);
    const invalid = roster.filter(s => isBad(draft[s.id]));
    const entered = roster.filter(s => draft[s.id] !== "" && draft[s.id] !== undefined && !invalid.includes(s));
    const [saving, setSaving] = useState(false);
    const existing = (studentId: string) => results.find(r => r.examId === exam?.id && r.studentId === studentId && r.subject === subject);

    const saveMarks = async () => {
        if (!exam || saving) return;
        if (invalid.length) { toast.error(`Fix ${invalid.length} invalid mark${invalid.length === 1 ? "" : "s"} before saving.`); return; }
        // marks taken away are removed; the others are saved for the whole class in one request
        const cleared = roster.filter(s => draft[s.id] === "").map(s => existing(s.id)?.id).filter(Boolean) as string[];
        const rows: Result[] = entered.map(s => ({ id: existing(s.id)?.id || `${exam.id}|${s.id}|${subject}`, examId: exam.id, studentId: s.id, subject, marks: Number(draft[s.id]) }));
        setSaving(true);
        const ok = await settle(Promise.resolve(cleared.length ? resultsApi.removeMany(cleared, "Mark cleared on the marks entry screen") : undefined)
            .then(() => rows.length ? resultsApi.upsertMany(rows) : undefined));
        setSaving(false);
        if (ok) toast.success(`${rows.length} ${subject} marks saved for ${cls?.name}`);
    };
    const downloadMarkSheet = () => exportXlsx(fileStamp(`${exam?.name} ${cls?.name} ${subject} mark sheet`), {
        headers: ["Admission No", "Student Name", "Marks"],
        rows: roster.map(s => [s.id, s.name, draft[s.id] === "" || draft[s.id] === undefined ? null : Number(draft[s.id])]),
    }, "Marks");
    const nextRow = (input: HTMLInputElement) => (input.closest("tr")?.nextElementSibling?.querySelector("input") as HTMLInputElement | null)?.focus();

    return <>
        {exam?.status === "Completed" && <div className="import-alert"><Icon name="lock" size={16}/><div><b>This exam is completed</b><p>Saved marks are used to build report cards and certificates.</p></div></div>}
        <section className="panel template-datatable marks-entry">
            <div className="panel-heading">
                <div><h2>{subject} Mark Sheet</h2><p>{exam?.name} · {cls?.name} · {roster.length} students</p></div>
                <div className="table-tools">
                    <button onClick={downloadMarkSheet}><Icon name="download" size={14}/> Download Sheet</button>
                    <button onClick={onUpload}><Icon name="upload" size={14}/> Upload Marks</button>
                    <button onClick={() => setDraft(Object.fromEntries(roster.map(s => [s.id, ""])))}>Clear</button>
                </div>
            </div>
            <div className="table-wrap dt-scroll" style={{ maxHeight: 560 }}>
                <table>
                    <thead><tr><th>#</th><th>Admission No</th><th>Student</th><th>Marks (/{exam?.maxMarks})</th><th>Percent</th><th>Grade</th><th>Remark</th></tr></thead>
                    <tbody>
                        {roster.map((s, i) => {
                            const raw = draft[s.id] ?? "";
                            const bad = invalid.includes(s);
                            const percent = raw === "" || bad ? null : Number(raw) / max * 100;
                            const g = percent === null ? null : gradeFor(percent, grades);
                            return <tr key={s.id} className={bad ? "has-error" : ""}>
                                <td>{i + 1}</td><td><b className="record-id">{s.id}</b></td>
                                <td><b className="text-title">{s.name}</b></td>
                                <td>
                                    <input className="marks-input" type="number" inputMode="decimal" min={0} max={max} step="0.01" value={raw} aria-label={`Marks for ${s.name}`}
                                        onChange={e => {
                                            const value = e.target.value;
                                            if (value === "" || /^\d*(\.\d{0,2})?$/.test(value)) setDraft({ ...draft, [s.id]: value });
                                        }}
                                        onKeyDown={e => { if (e.key === "Enter") nextRow(e.currentTarget); }}/>
                                    {bad && <small className="mark-error">0 – {exam?.maxMarks}</small>}
                                </td>
                                <td>{percent === null ? "—" : pct(percent, 0)}</td>
                                <td>{g ? <span className={gradeClass(g.id)}>{g.id}</span> : "—"}</td>
                                <td>{g?.remark || "—"}</td>
                            </tr>;
                        })}
                        {!roster.length && <tr><td colSpan={7} className="dt-empty"><b>No active students in this class.</b></td></tr>}
                    </tbody>
                </table>
            </div>
            <div className="attendance-submit">
                <span className="muted">Press Enter to move to the next student.</span>
                <button className="btn btn-primary" onClick={saveMarks} disabled={!roster.length || saving}><Icon name="check" size={15}/> Save Marks</button>
            </div>
        </section>
    </>;
}
