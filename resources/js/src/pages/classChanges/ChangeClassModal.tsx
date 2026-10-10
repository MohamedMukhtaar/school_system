import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Modal from "../../components/Modal";
import SearchSelect from "../../components/SearchSelect";
import axiosInstance from "../../utils/axios";
import { apiError } from "../../lib/remote";
import { ACADEMIC_YEAR, todayIso, useCollection } from "../../lib/schoolData";
import { classLabel, dbIdOf, reloadAfterMove } from "./shared";

type Props = { open: boolean; onClose: () => void };

/** Moves one student to another class of the same academic year (e.g. Grade 6 - A → Grade 6 - B). */
export default function ChangeClassModal({ open, onClose }: Props) {
    const [students] = useCollection("students");
    const [classes] = useCollection("classes");
    const [form, setForm] = useState({ studentId: "", classId: "", reason: "", date: todayIso() });
    const [busy, setBusy] = useState(false);
    useEffect(() => { if (open) setForm({ studentId: "", classId: "", reason: "", date: todayIso() }); }, [open]);

    const student = students.find(s => s.id === form.studentId);
    const current = classes.find(c => c.id === student?.classId);
    const year = current?.academicYear || ACADEMIC_YEAR;
    const targets = useMemo(() => classes.filter(c => c.status === "Active" && (c.academicYear || ACADEMIC_YEAR) === year && c.id !== current?.id), [classes, year, current?.id]);
    const choices = students.filter(s => s.status === "Active").map(s => ({ value: s.id, label: s.name, pick: `${s.name} -- ${classes.find(c => c.id === s.classId)?.name || "no class"}`, hint: s.id }));

    const save = async () => {
        const target = classes.find(c => c.id === form.classId);
        if (!student || !target) { toast.error("Choose the student and the new class."); return; }
        setBusy(true);
        try {
            const response = await axiosInstance.post(`/school/students/${dbIdOf(student)}/change-class`, { class_id: dbIdOf(target), reason: form.reason || null, date: form.date });
            await reloadAfterMove();
            toast.success(response.data?.message || "Class changed");
            onClose();
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    return <Modal open={open} onClose={onClose} title="Change Class" subtitle="Move one student to another class in the same academic year."
        footer={<><button className="btn btn-cancel" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || !form.studentId || !form.classId} onClick={() => void save()}>{busy ? "Saving…" : "Change Class"}</button></>}>
        <div className="form-grid clean-form">
            <label className="field full"><span>Student <i>*</i></span>
                <SearchSelect value={form.studentId} onChange={v => setForm({ ...form, studentId: v, classId: "" })} choices={choices} placeholder="Select student"/>
            </label>
            <label className="field"><span>Current Class</span><input readOnly disabled value={classLabel(current)}/></label>
            <label className="field"><span>New Class <i>*</i></span>
                <select value={form.classId} onChange={e => setForm({ ...form, classId: e.target.value })} disabled={!student}>
                    <option value="">Select class</option>
                    {targets.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
            </label>
            <label className="field"><span>Date</span><input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/></label>
            <label className="field full"><span>Reason</span><textarea rows={2} value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Parent request, class balance"/></label>
        </div>
    </Modal>;
}
