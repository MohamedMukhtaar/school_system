/* Exam Results (table results): result sheet, marks entry and result slips for one exam and class. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import { sheetFromColumns } from "../../components/DataTable";
import { computeResults, ordinal, pct, StudentResult, subjectStats } from "../../lib/analytics";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import { ACADEMIC_YEAR, collectionApi, useCollection, useSubjects } from "../../lib/schoolData";
import type { IRootState } from "../../store";
import MarksEntry, { useMarksDraft } from "./MarksEntry";
import ResultSheet, { sheetColumns } from "./ResultSheet";
import ResultSlip from "./ResultSlip";
import ResultImports from "./ResultImports";
import MarksSheets from "./MarksSheets";
import { Tab, TABS } from "./shared";
import { usePermission } from "../../hooks/usePermission";

export default function ResultsPage() {
    const [exams] = useCollection("exams");
    const [allClasses] = useCollection("classes");
    const [shifts] = useCollection("shifts");
    const [students] = useCollection("students");
    const [results] = useCollection("results");
    const [grades] = useCollection("grades");
    const [teachers] = useCollection("teachers");
    const [teacherClasses] = useCollection("subjectClasses");
    const user = useSelector((state: IRootState) => state.auth.user);
    const { hasPermission } = usePermission();
    const linkedTeacher = teachers.find(person => String(person.userId || "") === String(user?.id || ""));
    const isTeacherUser = hasPermission("view teacher portal") && !!linkedTeacher;
    const assignments = teacherClasses.filter(item => item.academicYear === ACADEMIC_YEAR && item.status !== "Inactive" && item.teacherId === linkedTeacher?.id);
    const assignedClassIds = new Set(assignments.map(item => String(item.classId)));
    const [shiftId, setShiftId] = useState(() => shifts.find(shift => shift.status === "Active")?.id || "");
    const selectedShift = shifts.find(shift => shift.id === shiftId);
    useEffect(() => { if (!shifts.some(shift => shift.id === shiftId)) setShiftId(shifts.find(shift => shift.status === "Active")?.id || ""); }, [shifts.length]); // eslint-disable-line react-hooks/exhaustive-deps
    const shiftClasses = allClasses.filter(item => !selectedShift || item.shift === selectedShift.name);
    const classes = isTeacherUser ? shiftClasses.filter(item => assignedClassIds.has(item.id)) : shiftClasses;
    const allSubjects = useSubjects();
    const [tab, setTab] = useState<Tab>(isTeacherUser ? "entry" : "sheet");
    const [examId, setExamId] = useState(exams[0]?.id || "");
    const [classId, setClassId] = useState(classes[0]?.id || "");
    const [subject, setSubject] = useState("");
    const [studentId, setStudentId] = useState("");
    const [importOpen, setImportOpen] = useState<"results" | "marks" | null>(null);
    useEffect(() => { if (isTeacherUser && tab !== "entry") setTab("entry"); }, [isTeacherUser, tab]);

    const exam = exams.find(e => e.id === examId) || exams[0];
    const cls = classes.find(c => c.id === classId);
    const SUBJECTS = isTeacherUser
        ? assignments.filter(item => item.classId === classId).map(item => String(item.subject))
        : allSubjects;
    useEffect(() => { if (!classId && classes[0]) setClassId(classes[0].id); }, [classId, classes.length]);
    useEffect(() => { if (!examId && exams[0]) setExamId(exams[0].id); }, [examId, exams.length]);
    useEffect(() => { if (!SUBJECTS.includes(subject)) setSubject(SUBJECTS[0] || ""); }, [classId, SUBJECTS.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
    const roster = useMemo(() => students.filter(s => s.classId === classId && s.status === "Active").sort((a, b) => a.name.localeCompare(b.name)), [students, classId]);
    const sheet = useMemo(() => computeResults(exam, roster, results, grades), [exam, roster, results, grades]);
    const stats = useMemo(() => subjectStats(exam, results, SUBJECTS, new Set(roster.map(s => s.id))), [exam, results, roster, SUBJECTS]);
    const slipStudent = sheet.find(r => r.id === studentId) || sheet[0];
    const teacherOf = (subj: string) => teachers.find(t => t.subject === subj && t.status === "Active")?.name || "—";
    const [draft, setDraft] = useMarksDraft({ exam, cls, roster, subject, results });

    const columns = sheetColumns(SUBJECTS, exam);
    const classAverage = sheet.reduce((a, r) => a + r.average, 0) / Math.max(1, sheet.length);
    // exports follow the result sheet as shown (search and sort applied)
    const shown = useRef<StudentResult[]>(sheet);
    const exportSheetView = (format: ExportFormat) => exportSheet(format, `${exam?.name} Results ${cls?.name}`,
        sheetFromColumns(columns, tab === "sheet" ? shown.current : sheet), `${cls?.name} · ${sheet.length} students · class average ${pct(classAverage)}`);

    const completed = exam?.status === "Completed";

    return <div className="operations-page results-page">
        <PageHead title={isTeacherUser ? "My Marks Entry" : "Exam Results"} description={isTeacherUser ? "Enter marks only for your assigned classes and subjects." : "Enter marks, review class result sheets, rank students and print result slips."} onExport={isTeacherUser ? undefined : exportSheetView}>
            {!isTeacherUser && <button className="btn btn-secondary" onClick={() => setImportOpen("results")}><Icon name="upload" size={16}/> Import Results</button>}
            {!isTeacherUser && <button className="btn btn-primary" onClick={() => setTab("entry")}><Icon name="edit" size={16}/> Enter Marks</button>}
        </PageHead>
        {!isTeacherUser && <ModuleTabs group="exams"/>}
        {!isTeacherUser && <div className="segmented no-print">{TABS.map(([k, label]) => <button key={k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{label}</button>)}</div>}

        <section className="panel filter-card no-print">
            <label>Exam<select value={exam?.id || ""} onChange={e => setExamId(e.target.value)}><option value="">Select exam</option>{exams.map(e => <option key={e.id} value={e.id}>{e.name} ({e.status})</option>)}</select></label>
            <label>Shift<select value={shiftId} onChange={e => { setShiftId(e.target.value); setClassId(""); setStudentId(""); }}><option value="" disabled>Select shift</option>{shifts.filter(shift => shift.status === "Active").map(shift => <option key={shift.id} value={shift.id}>{shift.name}</option>)}</select></label>
            <label>Class<select value={classId} onChange={e => { setClassId(e.target.value); setStudentId(""); }}><option value="">Select assigned class</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            {tab === "entry" && <label>Subject<select value={subject} onChange={e => setSubject(e.target.value)}>{SUBJECTS.map(s => <option key={s}>{s}</option>)}</select></label>}
            {tab === "slip" && <label>Student<select value={slipStudent?.id || ""} onChange={e => setStudentId(e.target.value)}>{sheet.map(r => <option key={r.id} value={r.id}>{r.student.name} · {ordinal(r.position)}</option>)}</select></label>}
            <div className="filter-meta"><span>Max <b>{exam?.maxMarks}</b></span><span>Pass <b>{exam?.passMarks}</b></span><span className={`status-pill ${completed ? "" : "pending"}`}><i/> {exam?.status}</span></div>
        </section>

        {tab === "entry" && <MarksEntry exam={exam} cls={cls} roster={roster} subjects={SUBJECTS} subject={subject} results={results} grades={grades}
            draft={draft} setDraft={setDraft} onUpload={() => setImportOpen("marks")}/>}
        {tab === "sheet" && <ResultSheet sheet={sheet} columns={columns} stats={stats} grades={grades} viewRef={shown}
            title={`${exam?.name} Results ${cls?.name}`} subtitle={`${cls?.name} · ${exam?.name}`} onSlip={id => { setStudentId(id); setTab("slip"); }}/>}
        {tab === "sheets" && <MarksSheets exam={exam} cls={cls} roster={roster} subjects={SUBJECTS} results={results}/>}
        {tab === "slip" && <ResultSlip exam={exam} cls={cls} subjects={SUBJECTS} grades={grades} sheet={sheet} student={slipStudent} stats={stats} teacherOf={teacherOf}/>}

        <ResultImports open={importOpen} onClose={() => setImportOpen(null)} exams={exams} students={students} results={results} subjects={SUBJECTS}
            exam={exam} cls={cls} roster={roster} subject={subject}
            onMarks={rows => setDraft({ ...draft, ...Object.fromEntries(rows.map(r => [r.studentId, String(r.marks)])) })}/>
    </div>;
}
