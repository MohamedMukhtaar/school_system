import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Icon from "../components/Icon";
import PageHead from "../components/PageHead";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import ImportModal, { ImportField } from "../components/ImportModal";
import { BarList, ColumnChart, KpiRow } from "../components/Charts";
import { exportSheet, exportXlsx, fileStamp, printHeader, printHtml } from "../lib/spreadsheet";
import { autoComment, computeResults, ordinal, pct, StudentResult, subjectStats } from "../lib/analytics";
import { ACADEMIC_YEAR, collectionApi, gradeFor, Result, studentMetrics, useCollection, useSubjects } from "../lib/schoolData";
import Avatar from "../components/Avatar";
import ModuleTabs from "../components/ModuleTabs";

type Tab = "entry" | "sheet" | "cards";
const escape = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");

export default function Results() {
    const [exams] = useCollection("exams");
    const [classes] = useCollection("classes");
    const [students] = useCollection("students");
    const [results] = useCollection("results");
    const [grades] = useCollection("grades");
    const [teachers] = useCollection("teachers");
    const resultsApi = collectionApi("results");
    const SUBJECTS = useSubjects();
    const [tab, setTab] = useState<Tab>("sheet");
    const [examId, setExamId] = useState(exams[0]?.id || "");
    const [classId, setClassId] = useState(classes[0]?.id || "");
    const [subject, setSubject] = useState(SUBJECTS[0] || "");
    const [studentId, setStudentId] = useState("");
    const [importOpen, setImportOpen] = useState<"results" | "marks" | null>(null);

    const exam = exams.find(e => e.id === examId) || exams[0];
    const cls = classes.find(c => c.id === classId);
    const roster = useMemo(() => students.filter(s => s.classId === classId && s.status === "Active").sort((a, b) => a.name.localeCompare(b.name)), [students, classId]);
    const sheet = useMemo(() => computeResults(exam, roster, results, grades), [exam, roster, results, grades]);
    const stats = useMemo(() => subjectStats(exam, results, SUBJECTS, new Set(roster.map(s => s.id))), [exam, results, roster, SUBJECTS]);
    const cardStudent = sheet.find(r => r.id === studentId) || sheet[0];
    const subjectTeacher = (subj: string) => teachers.find(t => t.subject === subj && t.status === "Active")?.name || "—";

    /* ------------------------------ Marks entry ------------------------------ */
    const [draft, setDraft] = useState<Record<string, string>>({});
    const key = `${exam?.id}|${classId}|${subject}`;
    useEffect(() => {
        setDraft(Object.fromEntries(roster.map(s => [s.id, String(results.find(r => r.id === `${exam?.id}|${s.id}|${subject}`)?.marks ?? "")])));
        // re-seed only when the selection changes, not after every save
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, roster.length]);
    const invalid = roster.filter(s => draft[s.id] !== "" && draft[s.id] !== undefined && (Number.isNaN(Number(draft[s.id])) || Number(draft[s.id]) < 0 || Number(draft[s.id]) > (exam?.maxMarks || 100)));
    const entered = roster.filter(s => draft[s.id] !== "" && draft[s.id] !== undefined && !invalid.includes(s));
    const enteredMarks = entered.map(s => Number(draft[s.id]));
    const saveMarks = () => {
        if (!exam) return;
        if (invalid.length) { toast.error(`Fix ${invalid.length} invalid mark${invalid.length === 1 ? "" : "s"} before saving.`); return; }
        const cleared = new Set(roster.filter(s => draft[s.id] === "").map(s => `${exam.id}|${s.id}|${subject}`));
        const rows: Result[] = entered.map(s => ({ id: `${exam.id}|${s.id}|${subject}`, examId: exam.id, studentId: s.id, subject, marks: Number(draft[s.id]) }));
        resultsApi.removeMany([...cleared]);
        resultsApi.upsertMany(rows);
        toast.success(`${rows.length} ${subject} marks saved for ${cls?.name}`);
    };
    const downloadMarkSheet = () => exportXlsx(fileStamp(`${exam?.name} ${cls?.name} ${subject} mark sheet`), { headers: ["Admission No", "Student Name", "Marks"], rows: roster.map(s => [s.id, s.name, draft[s.id] === "" || draft[s.id] === undefined ? null : Number(draft[s.id])]) }, "Marks");

    /* ------------------------------ Result sheet ----------------------------- */
    const sheetColumns: Column<StudentResult>[] = [
        { key: "position", header: "Pos.", value: r => r.position, render: r => <span className={`position-badge p${Math.min(r.position, 4)}`}>{ordinal(r.position)}</span> },
        { key: "id", header: "Admission No", render: r => <b className="record-id">{r.id}</b> },
        { key: "name", header: "Student", value: r => r.student.name, render: r => <b className="text-title">{r.student.name}</b> },
        ...SUBJECTS.map(subj => ({ key: `s-${subj}`, header: subj, align: "center" as const, value: (r: StudentResult) => r.marks[subj] ?? "", render: (r: StudentResult) => r.marks[subj] === undefined ? <em className="muted">—</em> : <span className={r.marks[subj]! < (exam?.passMarks || 50) ? "mark-fail" : ""}>{r.marks[subj]}</span> })),
        { key: "total", header: "Total", align: "center", render: r => <b>{r.total}</b> },
        { key: "average", header: "Average", value: r => Number(r.average.toFixed(1)), render: r => pct(r.average) },
        { key: "grade", header: "Grade", value: r => r.grade.id, render: r => <span className={`grade-badge g-${r.grade.id.replace("+", "plus")}`}>{r.grade.id}</span> },
        { key: "result", header: "Result", value: r => r.passed ? "Pass" : "Fail", render: r => <span className={`status-pill ${r.passed ? "" : "overdue"}`}><i/> {r.passed ? "Pass" : "Fail"}</span> },
    ];
    const classAverage = sheet.reduce((a, r) => a + r.average, 0) / Math.max(1, sheet.length);
    const gradeCounts = grades.map(g => ({ label: g.id, value: sheet.filter(r => r.grade.id === g.id).length, tone: g.id === "F" ? "bad" as const : undefined }));

    /* ------------------------------ Report cards ----------------------------- */
    const cardHtml = (r: StudentResult) => {
        const m = studentMetrics(r.student);
        const rows = SUBJECTS.map(subj => { const mark = r.marks[subj]; const g = mark === undefined ? null : gradeFor(mark / (exam?.maxMarks || 100) * 100, grades); const avg = stats.find(s => s.subject === subj)?.average || 0; return `<tr><td>${subj}</td><td>${exam?.maxMarks}</td><td><b>${mark ?? "—"}</b></td><td>${avg.toFixed(1)}%</td><td>${g?.id ?? "—"}</td><td>${g?.remark ?? ""}</td></tr>`; }).join("");
        return `${printHeader("Student Report Card", `${exam?.name} · ${exam?.term} · Academic Year ${ACADEMIC_YEAR}`)}
            <div class="kpis"><div><small>Student</small><b>${escape(r.student.name)}</b></div><div><small>Admission No</small><b>${r.id}</b></div><div><small>Class</small><b>${escape(cls?.name)}</b></div><div><small>Result</small><b>${r.passed ? "PASS" : "FAIL"}</b></div></div>
            <table><thead><tr><th>Subject</th><th>Max</th><th>Marks</th><th>Class Avg</th><th>Grade</th><th>Remark</th></tr></thead><tbody>${rows}</tbody></table>
            <div class="kpis"><div><small>Total</small><b>${r.total} / ${r.count * (exam?.maxMarks || 100)}</b></div><div><small>Average</small><b>${pct(r.average)}</b></div><div><small>Grade</small><b>${r.grade.id}</b></div><div><small>Position</small><b>${ordinal(r.position)} of ${sheet.length}</b></div><div><small>Attendance</small><b>${pct(m.rate)}</b></div></div>
            <table><tr><th style="width:170px">Class Teacher Comment</th><td>${autoComment(r.average)}</td></tr><tr><th>Principal Comment</th><td>${r.passed ? "Promoted on merit. Well done." : "Requires improvement before the next term."}</td></tr><tr><th>Signatures</th><td style="height:50px">Class Teacher: ____________________ &nbsp;&nbsp; Principal: ____________________ &nbsp;&nbsp; Parent: ____________________</td></tr></table>`;
    };
    const printCards = (items: StudentResult[]) => { if (!items.length) { toast.error("No results to print for this selection."); return; } printHtml(`Report Cards ${cls?.name}`, items.map((r, i) => `<section class="${i < items.length - 1 ? "page-break" : ""}">${cardHtml(r)}</section>`).join("")); };

    /* ------------------------------- Imports -------------------------------- */
    const resultFields: ImportField[] = [
        { key: "examId", label: "Exam", required: true, hint: `Exam code or name, e.g. ${exams[0]?.id}` },
        { key: "studentId", label: "Admission No", required: true, aliases: ["student id", "admission number", "student"] },
        { key: "subject", label: "Subject", required: true, options: SUBJECTS },
        { key: "marks", label: "Marks", required: true, type: "number", min: 0, max: 100, aliases: ["score", "mark"] },
    ];
    const markFields: ImportField[] = [
        { key: "studentId", label: "Admission No", required: true, aliases: ["student id", "admission number"] },
        { key: "name", label: "Student Name", aliases: ["name", "student"] },
        { key: "marks", label: "Marks", required: true, type: "number", min: 0, max: exam?.maxMarks || 100, aliases: ["score", "mark"] },
    ];

    const exportSheetView = (format: "pdf" | "xlsx") => exportSheet(format, `${exam?.name} Results ${cls?.name}`, sheetFromColumns(sheetColumns, sheet), `${cls?.name} · ${sheet.length} students · class average ${pct(classAverage)}`);

    return <div className="operations-page results-page">
        <PageHead title="Exam Results" description="Enter marks, review class result sheets, rank students and print report cards." onPdf={() => exportSheetView("pdf")} onExcel={() => exportSheetView("xlsx")}>
            <button className="btn btn-secondary" onClick={() => setImportOpen("results")}><Icon name="upload" size={16}/> Import Results</button>
            <button className="btn btn-primary" onClick={() => setTab("entry")}><Icon name="edit" size={16}/> Enter Marks</button>
        </PageHead>
        <ModuleTabs group="exams"/>
        <div className="segmented no-print">{([["sheet", "Result Sheet"], ["entry", "Marks Entry"], ["cards", "Report Cards"]] as [Tab, string][]).map(([k, label]) => <button key={k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{label}</button>)}</div>

        <section className="panel filter-card no-print">
            <label>Exam<select value={exam?.id} onChange={e => setExamId(e.target.value)}>{exams.map(e => <option key={e.id} value={e.id}>{e.name} ({e.status})</option>)}</select></label>
            <label>Class<select value={classId} onChange={e => { setClassId(e.target.value); setStudentId(""); }}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            {tab === "entry" && <label>Subject<select value={subject} onChange={e => setSubject(e.target.value)}>{SUBJECTS.map(s => <option key={s}>{s}</option>)}</select></label>}
            {tab === "cards" && <label>Student<select value={cardStudent?.id || ""} onChange={e => setStudentId(e.target.value)}>{sheet.map(r => <option key={r.id} value={r.id}>{r.student.name} · {ordinal(r.position)}</option>)}</select></label>}
            <div className="filter-meta"><span>Max <b>{exam?.maxMarks}</b></span><span>Pass <b>{exam?.passMarks}</b></span><span className={`status-pill ${exam?.status === "Published" ? "" : "draft"}`}><i/> {exam?.status}</span></div>
            {exam && <button className="btn btn-light" onClick={() => { collectionApi("exams").update({ ...exam, status: exam.status === "Published" ? "Draft" : "Published" }); toast.success(`${exam.name} ${exam.status === "Published" ? "moved to draft" : "published"}`); }}>{exam.status === "Published" ? <><Icon name="unlock" size={15}/> Unpublish</> : <><Icon name="check" size={15}/> Publish Results</>}</button>}
        </section>

        {tab === "entry" && <>
            <KpiRow items={[
                { label: "Marks Entered", value: `${entered.length} / ${roster.length}`, hint: `${subject} · ${cls?.name}` },
                { label: "Subject Average", value: enteredMarks.length ? pct(enteredMarks.reduce((a, b) => a + b, 0) / enteredMarks.length / (exam?.maxMarks || 100) * 100) : "—", hint: "Of entered marks", tone: "blue" },
                { label: "Highest / Lowest", value: enteredMarks.length ? `${Math.max(...enteredMarks)} / ${Math.min(...enteredMarks)}` : "—", hint: `Out of ${exam?.maxMarks}`, tone: "green" },
                { label: "Pass Rate", value: enteredMarks.length ? pct(enteredMarks.filter(m => m >= (exam?.passMarks || 50)).length / enteredMarks.length * 100, 0) : "—", hint: `Pass mark ${exam?.passMarks}`, tone: "violet" },
            ]}/>
            {exam?.status === "Published" && <div className="import-alert"><Icon name="lock" size={16}/><div><b>These results are published</b><p>Changes you save will be visible on report cards immediately.</p></div></div>}
            <section className="panel template-datatable marks-entry">
                <div className="panel-heading"><div><h2>{subject} Mark Sheet</h2><p>{exam?.name} · {cls?.name} · {roster.length} students</p></div>
                    <div className="table-tools"><button onClick={downloadMarkSheet}><Icon name="download" size={14}/> Download Sheet</button><button onClick={() => setImportOpen("marks")}><Icon name="upload" size={14}/> Upload Marks</button><button onClick={() => setDraft(Object.fromEntries(roster.map(s => [s.id, ""])))}>Clear</button></div></div>
                <div className="table-wrap dt-scroll" style={{ maxHeight: 560 }}><table><thead><tr><th>#</th><th>Admission No</th><th>Student</th><th>Marks (/{exam?.maxMarks})</th><th>Percent</th><th>Grade</th><th>Remark</th></tr></thead>
                    <tbody>{roster.map((s, i) => {
                        const raw = draft[s.id] ?? "";
                        const bad = invalid.includes(s);
                        const percent = raw === "" || bad ? null : Number(raw) / (exam?.maxMarks || 100) * 100;
                        const g = percent === null ? null : gradeFor(percent, grades);
                        return <tr key={s.id} className={bad ? "has-error" : ""}>
                            <td>{i + 1}</td><td><b className="record-id">{s.id}</b></td>
                            <td><b className="text-title">{s.name}</b></td>
                            <td><input className="marks-input" inputMode="decimal" value={raw} onChange={e => setDraft({ ...draft, [s.id]: e.target.value.trim() })} onKeyDown={e => { if (e.key === "Enter") (e.currentTarget.closest("tr")?.nextElementSibling?.querySelector("input") as HTMLInputElement | null)?.focus(); }} aria-label={`Marks for ${s.name}`}/>{bad && <small className="mark-error">0 – {exam?.maxMarks}</small>}</td>
                            <td>{percent === null ? "—" : pct(percent, 0)}</td>
                            <td>{g ? <span className={`grade-badge g-${g.id.replace("+", "plus")}`}>{g.id}</span> : "—"}</td>
                            <td>{g?.remark || "—"}</td>
                        </tr>;
                    })}{!roster.length && <tr><td colSpan={7} className="dt-empty"><b>No active students in this class.</b></td></tr>}</tbody></table></div>
                <div className="attendance-submit"><span className="muted">Press Enter to move to the next student.</span><button className="btn btn-primary" onClick={saveMarks} disabled={!roster.length}><Icon name="check" size={15}/> Save Marks</button></div>
            </section>
        </>}

        {tab === "sheet" && <>
            <KpiRow items={[
                { label: "Students Ranked", value: sheet.length, hint: `${roster.length} in ${cls?.name}` },
                { label: "Class Average", value: pct(classAverage), hint: `Grade ${gradeFor(classAverage, grades).id}`, tone: "blue" },
                { label: "Pass Rate", value: pct(sheet.filter(r => r.passed).length / Math.max(1, sheet.length) * 100, 0), hint: `${sheet.filter(r => !r.passed).length} failed`, tone: "green" },
                { label: "Top Student", value: sheet[0]?.student.name || "—", hint: sheet[0] ? pct(sheet[0].average) : "", tone: "violet" },
            ]}/>
            <div className="report-charts">
                <section className="panel"><div className="panel-heading"><div><h2>Grade Distribution</h2><p>Students per grade band</p></div></div><ColumnChart items={gradeCounts}/></section>
                <section className="panel"><div className="panel-heading"><div><h2>Subject Averages</h2><p>{cls?.name} · {exam?.name}</p></div></div><BarList items={stats.filter(s => s.entries).map(s => ({ label: s.subject, value: s.average, tone: s.average < 50 ? "bad" : s.average < 65 ? "warn" : "good" }))} max={100} suffix="%" decimals={1}/></section>
            </div>
            <DataTable rows={sheet} columns={sheetColumns} title={`${exam?.name} Results ${cls?.name}`} selectable={false} initialSort={{ key: "position", dir: "asc" }} emptyText="No results recorded for this exam and class."
                actions={r => <button title="Report card" onClick={() => { setStudentId(r.id); setTab("cards"); }}><Icon name="file" size={15}/></button>}/>
        </>}

        {tab === "cards" && (cardStudent ? <>
            <div className="card-actions no-print"><button className="btn btn-light" onClick={() => printCards([cardStudent])}><Icon name="printer" size={15}/> Print / PDF This Card</button><button className="btn btn-secondary" onClick={() => printCards(sheet)}><Icon name="printer" size={15}/> Print All {sheet.length} Cards</button></div>
            <section className="panel report-card">
                <div className="report-student"><div className="userimgname"><Avatar name={cardStudent.student.name} photo={cardStudent.student.photo} size="xl"/><div><h2>{cardStudent.student.name}</h2><p>{cardStudent.id} · {cls?.name} · {exam?.name} · {ACADEMIC_YEAR}</p></div></div><span className={cardStudent.passed ? "" : "fail"}>{cardStudent.passed ? "PASS" : "FAIL"}</span></div>
                <div className="table-wrap"><table><thead><tr><th>Subject</th><th>Teacher</th><th>Maximum</th><th>Marks</th><th>Class Avg</th><th>Grade</th><th>Remark</th></tr></thead><tbody>{SUBJECTS.map(subj => { const mark = cardStudent.marks[subj]; const g = mark === undefined ? null : gradeFor(mark / (exam?.maxMarks || 100) * 100, grades); return <tr key={subj}><td><b>{subj}</b></td><td>{subjectTeacher(subj)}</td><td>{exam?.maxMarks}</td><td className={mark !== undefined && mark < (exam?.passMarks || 50) ? "mark-fail" : ""}>{mark ?? "—"}</td><td>{pct(stats.find(s => s.subject === subj)?.average || 0)}</td><td>{g ? <span className={`grade-badge g-${g.id.replace("+", "plus")}`}>{g.id}</span> : "—"}</td><td>{g?.remark || "—"}</td></tr>; })}</tbody></table></div>
                <div className="report-summary"><span><small>Total</small><b>{cardStudent.total} / {cardStudent.count * (exam?.maxMarks || 100)}</b></span><span><small>Average</small><b>{pct(cardStudent.average)}</b></span><span><small>Grade</small><b>{cardStudent.grade.id} · {cardStudent.grade.remark}</b></span><span><small>Position</small><b>{ordinal(cardStudent.position)} of {sheet.length}</b></span><span><small>Attendance</small><b>{pct(studentMetrics(cardStudent.student).rate)}</b></span></div>
                <div className="report-comments"><p><b>Class Teacher Comment</b>{autoComment(cardStudent.average)}</p><p><b>Principal Comment</b>{cardStudent.passed ? "Promoted on merit. Well done." : "Requires improvement before the next term."}</p></div>
            </section>
        </> : <section className="panel report-placeholder"><div><Icon name="file" size={28}/><h2>No report cards yet</h2><p>Enter or import marks for {cls?.name} in {exam?.name} to generate report cards.</p></div></section>)}

        <ImportModal<Result> open={importOpen === "results"} onClose={() => setImportOpen(null)} title="Exam Results" fields={resultFields}
            existingIds={new Set(results.map(r => r.id))}
            build={v => {
                const e = exams.find(x => x.id.toLowerCase() === v.examId.toLowerCase() || x.name.toLowerCase() === v.examId.toLowerCase());
                const s = students.find(x => x.id.toLowerCase() === v.studentId.toLowerCase());
                const errors = [!e && `Exam "${v.examId}" does not exist`, !s && `Student "${v.studentId}" does not exist`, e && Number(v.marks) > e.maxMarks && `Marks exceed the exam maximum of ${e.maxMarks}`].filter(Boolean) as string[];
                return errors.length || !e || !s ? { errors } : { errors: [], row: { id: `${e.id}|${s.id}|${v.subject}`, examId: e.id, studentId: s.id, subject: v.subject, marks: Number(v.marks) } };
            }}
            onImport={rows => resultsApi.upsertMany(rows)}
            sampleRows={[[exam?.id || "T1-MID", roster[0]?.id || "STU-2026-001", "Mathematics", "78"], [exam?.id || "T1-MID", roster[0]?.id || "STU-2026-001", "English", "84"]]}/>
        <ImportModal<Result> open={importOpen === "marks"} onClose={() => setImportOpen(null)} title={`${subject} Marks`} fields={markFields}
            existingIds={new Set(results.filter(r => r.examId === exam?.id && r.subject === subject).map(r => r.id))}
            build={v => {
                const s = roster.find(x => x.id.toLowerCase() === v.studentId.toLowerCase());
                return !s || !exam ? { errors: [`${v.studentId} is not an active student in ${cls?.name}`] } : { errors: [], row: { id: `${exam.id}|${s.id}|${subject}`, examId: exam.id, studentId: s.id, subject, marks: Number(v.marks) } };
            }}
            onImport={rows => { const out = resultsApi.upsertMany(rows); setDraft(current => ({ ...current, ...Object.fromEntries(rows.map(r => [r.studentId, String(r.marks)])) })); return out; }}
            sampleRows={roster.slice(0, 3).map(s => [s.id, s.name, ""])}/>
    </div>;
}
