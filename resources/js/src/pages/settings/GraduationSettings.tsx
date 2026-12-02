import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { apiError } from "../../lib/remote";
import axiosInstance from "../../utils/axios";
import { enrollments as enrollmentStore, students as studentStore } from "../../lib/remoteCollections";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import DataTable, { Column } from "../../components/DataTable";
import SearchSelect from "../../components/SearchSelect";
import { ACADEMIC_YEAR, formatDate, Rec, SYSTEM_ACTOR, useDb } from "../../lib/schoolData";

/** Settings → Graduation: mark a whole class as graduated for an academic year. */
export default function GraduationSettings() {
    const { db } = useDb();
    const { classes, students, enrollments, academicYears } = db;
    // graduation batches are kept in the database (table graduations)
    const [graduations, setGraduations] = useState<Rec[]>([]);
    const [busy, setBusy] = useState(false);
    const loadBatches = () => axiosInstance.get("/school/graduations").then(r => setGraduations((r.data?.data || []).map((g: any) => ({
        id: `GRD-${String(g.id).padStart(3, "0")}`, apiId: g.id, classId: g.school_class?.code || "", className: g.school_class?.name || "",
        academicYear: g.academic_year ? `${String(g.academic_year.start_date).slice(0, 4)}/${String(g.academic_year.end_date).slice(2, 4)}` : "",
        date: String(g.graduated_on || "").slice(0, 10), count: g.student_count, updatedBy: g.editor?.name || g.created_by_user?.name || "",
    })))).catch(error => toast.error(apiError(error)));
    useEffect(() => { void loadBatches(); }, []);
    const [classId, setClassId] = useState("");
    const [year, setYear] = useState(ACADEMIC_YEAR);
    const [confirm, setConfirm] = useState(false);
    const [undo, setUndo] = useState<Rec | null>(null);

    const cls = classes.find(c => c.id === classId);
    // students enrolled in that class for that year who have not graduated or left
    const candidates = useMemo(() => {
        const ids = new Set(enrollments.filter(e => e.classId === classId && e.academicYear === year && e.status === "Active").map(e => String(e.studentId)));
        return students.filter(s => ids.has(s.id) && s.status === "Active");
    }, [enrollments, students, classId, year]);
    const already = graduations.find(g => g.classId === classId && g.academicYear === year);

    /** The students and their enrollments change on the server; reload them so every page shows the new status. */
    const refresh = () => Promise.all([studentStore.load(true), enrollmentStore.load(true), loadBatches()]);

    const graduate = async () => {
        if (busy) return;
        setBusy(true);
        try {
            const response = await axiosInstance.post("/school/graduations", { class_code: classId, academic_year: year });
            toast.success(response.data?.message || `${cls?.name} graduated (${year})`);
            await refresh();
            setConfirm(false); setClassId("");
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    const revert = async () => {
        if (!undo || busy) return;
        setBusy(true);
        try {
            await axiosInstance.delete(`/school/graduations/${undo.apiId}`);
            toast.success("Graduation undone — students are active again");
            await refresh();
            setUndo(null);
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    const className = (id: unknown) => classes.find(c => c.id === id)?.name || graduations.find(g => g.classId === id)?.className as string || String(id);
    const columns: Column<Rec>[] = [
        { key: "id", header: "Batch", render: g => <span className="record-id">{g.id}</span> },
        { key: "classId", header: "Class", value: g => className(g.classId), render: g => <b className="text-title">{className(g.classId)}</b> },
        { key: "academicYear", header: "Academic Year" },
        { key: "count", header: "Students", align: "center" },
        { key: "date", header: "Graduated On", value: g => String(g.date), render: g => formatDate(String(g.date)) },
        { key: "updatedBy", header: "Who", value: g => String(g.updatedBy || SYSTEM_ACTOR) },
    ];

    return <div className="settings-graduation">
        <div className="settings-title"><div><h2>Graduation</h2><p>Choose a class and academic year to graduate every active student in that class.</p></div></div>
        <section className="panel graduation-form clean-form">
            <div className="field"><span>Class <i>*</i></span><SearchSelect value={classId} onChange={setClassId} choices={classes.map(c => ({ value: c.id, label: c.name }))} placeholder="Select class"/></div>
            <div className="field"><span>Academic Year <i>*</i></span><SearchSelect value={year} onChange={setYear} choices={academicYears.map(y => ({ value: y.id, label: y.id }))} placeholder="Select academic year"/></div>
            <div className="graduation-summary">{!classId ? <span className="muted">Select a class to see who will graduate.</span> : already && !candidates.length ? <span className="muted">{cls?.name} already graduated for {year}.</span> : <span><b>{candidates.length}</b> active student{candidates.length === 1 ? "" : "s"} in {cls?.name} for {year}</span>}</div>
            <button className="btn btn-primary" disabled={!classId || !candidates.length} onClick={() => setConfirm(true)}><Icon name="award" size={16}/> Graduate Class</button>
        </section>
        {classId && candidates.length > 0 && <div className="chip-list graduation-preview">{candidates.map(s => <span key={s.id} className="chip">{s.name}</span>)}</div>}
        <DataTable rows={graduations} columns={columns} title="Graduated Classes" selectable={false} emptyText="No classes have been graduated yet."
            actions={g => <button title="Undo graduation" onClick={() => setUndo(g)}><Icon name="refresh" size={14}/></button>}/>
        <Modal variant="confirm" open={confirm} onClose={() => setConfirm(false)} title={`Graduate ${cls?.name}?`} subtitle={`${candidates.length} students will be marked Graduated for ${year}. They leave the active student lists, attendance and fee totals. You can undo this from the table below.`}
            footer={<><button className="btn btn-cancel" onClick={() => setConfirm(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void graduate()}>{busy ? "Graduating…" : "Yes, Graduate"}</button></>}><></></Modal>
        <Modal variant="confirm" open={!!undo} onClose={() => setUndo(null)} title="Undo graduation?" subtitle={undo ? `${undo.count} students of ${className(undo.classId)} (${undo.academicYear}) will become Active again.` : ""}
            footer={<><button className="btn btn-cancel" onClick={() => setUndo(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void revert()}>{busy ? "Undoing…" : "Yes, Undo"}</button></>}><></></Modal>
    </div>;
}
