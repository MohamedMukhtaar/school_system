import { FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Modal from "../../components/Modal";
import SearchSelect from "../../components/SearchSelect";
import axiosInstance from "../../utils/axios";
import { apiError } from "../../lib/remote";
import { todayIso, useCollection } from "../../lib/schoolData";
import { classLabel, dbIdOf, reloadAfterMove } from "./shared";

type Branch = { id: number; name: string; code: string; status: string };
type TargetClass = { id: number; name: string; room?: string; capacity?: number };
type TargetContext = { branch: Branch; academic_year: { id: number; name: string }; classes: TargetClass[] };
type Props = { open: boolean; onClose: () => void };

/** Moves a student's active enrollment to a class in another branch. */
export default function BranchTransferModal({ open, onClose }: Props) {
    const [students] = useCollection("students");
    const [classes] = useCollection("classes");
    const [branches, setBranches] = useState<Branch[]>([]);
    const [sourceBranchId, setSourceBranchId] = useState<number | null>(null);
    const [target, setTarget] = useState<TargetContext | null>(null);
    const [loadingTarget, setLoadingTarget] = useState(false);
    const [busy, setBusy] = useState(false);
    const [form, setForm] = useState({ studentId: "", branchId: "", classId: "", date: todayIso(), reason: "" });

    useEffect(() => {
        if (!open) return;
        setForm({ studentId: "", branchId: "", classId: "", date: todayIso(), reason: "" });
        setTarget(null);
        setLoadingTarget(false);
        void Promise.all([axiosInstance.get("/branches"), axiosInstance.get("/branches/current")])
            .then(([list, current]) => {
                setBranches((list.data?.data || []).filter((branch: Branch) => branch.status === "active"));
                setSourceBranchId(Number(current.data?.data?.branch?.id || 0) || null);
            })
            .catch(error => toast.error(apiError(error)));
    }, [open]);

    useEffect(() => {
        if (!open || !form.branchId) { setTarget(null); return; }
        setLoadingTarget(true);
        setForm(current => ({ ...current, classId: "" }));
        axiosInstance.get(`/school/branch-transfer-options/${form.branchId}`)
            .then(response => setTarget(response.data?.data || null))
            .catch(error => { setTarget(null); toast.error(apiError(error)); })
            .finally(() => setLoadingTarget(false));
    }, [form.branchId, open]);

    const student = students.find(item => item.id === form.studentId);
    const currentClass = classes.find(item => item.id === student?.classId);
    const studentChoices = useMemo(() => students.filter(item => item.status === "Active" && item.classId).map(item => ({
        value: item.id,
        label: item.name,
        pick: `${item.name} — ${classes.find(cls => cls.id === item.classId)?.name || "No class"}`,
        hint: item.id,
    })), [students, classes]);
    const targetBranches = branches.filter(branch => branch.id !== sourceBranchId);
    const selectedClass = target?.classes.find(item => String(item.id) === form.classId);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!student || !target || !form.classId || busy) return;
        if (form.reason.trim().length < 3) { toast.error("Give a brief reason for this branch transfer."); return; }
        setBusy(true);
        try {
            const response = await axiosInstance.post(`/school/students/${dbIdOf(student)}/branch-transfer`, {
                to_branch_id: target.branch.id,
                to_class_id: Number(form.classId),
                date: form.date,
                reason: form.reason.trim(),
            });
            await reloadAfterMove();
            toast.success(response.data?.message || "Student transferred to the new branch");
            onClose();
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    return <Modal open={open} onClose={() => !busy && onClose()} size="wide" title="Branch Transfer" subtitle="Move an active student to another branch and enroll them in a target class."
        footer={<><button type="button" className="btn btn-cancel" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" form="branch-transfer-form" disabled={busy || !student || !target || !form.classId || form.reason.trim().length < 3}>{busy ? "Transferring…" : "Transfer Student"}</button></>}>
        <form id="branch-transfer-form" className="form-grid clean-form" onSubmit={submit}>
            <div className="conflict-alert full"><b>Important:</b> the student profile and active enrollment move to the target branch. Previous enrollment and finance records remain in the source branch history.</div>
            <label className="field full"><span>Student <i>*</i></span><SearchSelect value={form.studentId} onChange={studentId => setForm(current => ({ ...current, studentId }))} choices={studentChoices} placeholder="Search active student"/></label>
            <label className="field"><span>Current Class</span><input readOnly disabled value={classLabel(currentClass)}/></label>
            <label className="field"><span>Target Branch <i>*</i></span><select value={form.branchId} onChange={event => setForm(current => ({ ...current, branchId: event.target.value }))}><option value="">Select branch</option>{targetBranches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}{branch.code ? ` (${branch.code})` : ""}</option>)}</select></label>
            <label className="field"><span>Target Academic Year</span><input readOnly disabled value={target ? target.academic_year.name : form.branchId ? (loadingTarget ? "Loading…" : "Not available") : "Choose target branch first"}/></label>
            <label className="field"><span>Target Class <i>*</i></span><select value={form.classId} disabled={!target || loadingTarget} onChange={event => setForm(current => ({ ...current, classId: event.target.value }))}><option value="">{loadingTarget ? "Loading classes…" : "Select target class"}</option>{target?.classes.map(item => <option key={item.id} value={item.id}>{item.name}{item.room ? ` · ${item.room}` : ""}{item.capacity ? ` (${item.capacity} seats)` : ""}</option>)}</select></label>
            <label className="field"><span>Transfer Date <i>*</i></span><input type="date" value={form.date} onChange={event => setForm(current => ({ ...current, date: event.target.value }))}/></label>
            <label className="field"><span>Selected Placement</span><input readOnly disabled value={selectedClass ? `${target?.branch.name} · ${selectedClass.name}` : "Choose target class"}/></label>
            <label className="field full"><span>Reason <i>*</i></span><textarea rows={3} value={form.reason} onChange={event => setForm(current => ({ ...current, reason: event.target.value }))} placeholder="e.g. Family relocation, requested branch change"/></label>
        </form>
    </Modal>;
}
