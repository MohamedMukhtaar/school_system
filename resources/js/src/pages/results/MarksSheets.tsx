/* Marks Sheets tab: every subject of the class with its teacher. Download a subject's sheet, give it to the teacher,
   and upload it when the marks are filled in. */
import { useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import { settle } from "../../lib/remote";
import { collectionApi, useCollection } from "../../lib/schoolData";
import type { Exam, Result, SchoolClass, Student } from "../../lib/schoolData";
import { downloadMarksSheet, ParsedSheet, readMarksSheet } from "./marksSheetFile";

type Props = { exam?: Exam; cls?: SchoolClass; roster: Student[]; subjects: string[]; results: Result[] };

export default function MarksSheets({ exam, cls, roster, subjects, results }: Props) {
    const [subjectClasses] = useCollection("subjectClasses");
    const [teachers] = useCollection("teachers");
    const [exams] = useCollection("exams");
    const [classes] = useCollection("classes");
    const [students] = useCollection("students");
    const [parsed, setParsed] = useState<ParsedSheet | null>(null);
    const [saving, setSaving] = useState(false);
    const file = useRef<HTMLInputElement>(null);

    // the class's own subjects (Teacher Classes), else every subject
    const assigned = subjectClasses.filter(s => s.classId === cls?.id && s.status !== "Inactive");
    const list = (assigned.length ? [...new Set(assigned.map(s => String(s.subject)))] : subjects).map(subject => {
        const teacherId = assigned.find(s => s.subject === subject)?.teacherId;
        const entered = roster.filter(s => results.some(r => r.examId === exam?.id && r.studentId === s.id && r.subject === subject)).length;
        return { subject, teacher: teachers.find(t => t.id === teacherId)?.name || "—", entered };
    });

    const download = (subject: string) => { if (exam && cls) downloadMarksSheet(exam, cls, subject, roster, results); };
    const downloadAll = () => list.forEach((row, i) => setTimeout(() => download(row.subject), i * 400));
    const upload = async (picked?: File) => {
        if (!picked) return;
        try { setParsed(await readMarksSheet(picked, { exams, classes, students, subjects })); }
        catch (error) { toast.error(error instanceof Error ? error.message : "The file could not be read."); }
        finally { if (file.current) file.current.value = ""; }
    };
    const save = async () => {
        if (!parsed?.rows.length) return;
        setSaving(true);
        const ok = await settle(collectionApi("results").upsertMany(parsed.rows), `${parsed.rows.length} ${parsed.subject} marks saved`);
        setSaving(false);
        if (ok) setParsed(null);
    };
    const target = parsed && `${classes.find(c => c.id === parsed.classId)?.name} · ${parsed.subject} · ${exams.find(e => e.id === parsed.examId)?.name}`;

    return <section className="panel template-datatable">
        <div className="panel-heading">
            <div><h2>Marks Sheets · {cls?.name} · {exam?.name}</h2><p>One Excel sheet per subject with the students listed. The teacher fills in the Marks column and you upload it back.</p></div>
            <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-light" disabled={!exam || !cls || !list.length} onClick={downloadAll}><Icon name="download" size={15}/> Download All</button>
                <button className="btn btn-primary" onClick={() => file.current?.click()}><Icon name="upload" size={15}/> Upload Sheet</button>
                <input ref={file} type="file" accept=".xlsx,.csv" hidden onChange={e => void upload(e.target.files?.[0])}/>
            </div>
        </div>
        <div className="table-wrap"><table>
            <thead><tr><th>Subject</th><th>Teacher</th><th className="align-center">Marks Entered</th><th>Status</th><th className="align-center">Sheet</th></tr></thead>
            <tbody>{list.map(row => <tr key={row.subject}>
                <td><b className="text-title">{row.subject}</b></td>
                <td>{row.teacher}</td>
                <td className="align-center">{row.entered} / {roster.length}</td>
                <td><span className={`status-pill ${row.entered >= roster.length && roster.length ? "" : "pending"}`}><i/> {row.entered >= roster.length && roster.length ? "Complete" : row.entered ? "In progress" : "Not started"}</span></td>
                <td className="align-center"><button className="btn btn-light btn-sm" onClick={() => download(row.subject)}><Icon name="download" size={13}/> Download</button></td>
            </tr>)}
            {!list.length && <tr><td colSpan={5} className="dt-empty"><b>No subjects for this class.</b></td></tr>}</tbody>
        </table></div>
        <Modal open={!!parsed} onClose={() => setParsed(null)} title="Upload Marks Sheet" subtitle={target || ""}
            footer={<><button className="btn btn-cancel" onClick={() => setParsed(null)}>Cancel</button><button className="btn btn-primary" disabled={saving || !parsed?.rows.length} onClick={() => void save()}>{saving ? "Saving…" : `Save ${parsed?.rows.length || 0} Marks`}</button></>}>
            {parsed && <div>
                <p className="gen-summary"><b>{parsed.rows.length}</b> marks ready · <b>{parsed.skipped}</b> students without a mark (left as they are) · <b className={parsed.problems.length ? "gen-warning" : ""}>{parsed.problems.length}</b> problems</p>
                {parsed.problems.length > 0 && <ul style={{ maxHeight: 220, overflow: "auto", margin: "10px 0 0", paddingLeft: 18 }}>{parsed.problems.map(p => <li key={p} className="gen-warning">{p}</li>)}</ul>}
                {parsed.problems.length > 0 && <p className="muted-small">Rows with problems are not saved. Fix them in the sheet and upload it again, or save the good rows now.</p>}
            </div>}
        </Modal>
    </section>;
}
