/* Edit a report card's remarks and status (the marks part is rebuilt from the results). */
import { useEffect, useState } from "react";
import Modal from "../../components/Modal";
import { ReportCard, STATUSES } from "./shared";

type Props = { card: ReportCard | null; studentName: string; busy: boolean; onClose: () => void; onSave: (card: ReportCard) => void };

export default function RemarksModal({ card, studentName, busy, onClose, onSave }: Props) {
    const [form, setForm] = useState({ teacherRemarks: "", principalRemarks: "", status: "Draft" });
    useEffect(() => { if (card) setForm({ teacherRemarks: card.teacherRemarks, principalRemarks: card.principalRemarks, status: card.status }); }, [card]);
    const set = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));
    return <Modal open={!!card} onClose={onClose} title="Edit Report Card" subtitle={card ? `${studentName} · ${card.term} · ${card.academicYear}` : ""}
        footer={<><button className="btn btn-cancel" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="report-card-form" disabled={busy}>{busy ? "Saving…" : "Save Changes"}</button></>}>
        <form id="report-card-form" className="form-grid clean-form" onSubmit={e => { e.preventDefault(); if (card) onSave({ ...card, ...form }); }}>
            <label className="field full"><span>Class Teacher Remarks</span><textarea rows={3} value={form.teacherRemarks} onChange={e => set("teacherRemarks", e.target.value)}/></label>
            <label className="field full"><span>Principal Remarks</span><textarea rows={3} value={form.principalRemarks} onChange={e => set("principalRemarks", e.target.value)}/></label>
            <label className="field"><span>Status</span><select value={form.status} onChange={e => set("status", e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
        </form>
    </Modal>;
}
