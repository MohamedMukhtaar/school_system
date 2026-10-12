import { FormEvent, useMemo } from "react";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import SearchSelect from "../../components/SearchSelect";
import { useDb } from "../../lib/schoolData";
import { Award, ValueMode, employees, feeItemsFor, priceFor, siblingsOf, usePricing } from "../../lib/pricing";
import { money, todayIso } from "../settings/settingsKit";
import { localPhone } from "../../lib/entityConfigs/helpers";
import { ModeSwitch } from "./controls";

export type AwardForm = { studentId: string; schemeId: string; mode: ValueMode; value: string; linkedStaffId: string; startDate: string; endDate: string; note: string };

type Props = {
    open: boolean;
    form: AwardForm;
    setForm: (form: AwardForm) => void;
    onClose: () => void;
    onSubmit: (event: FormEvent) => void;
};

/** "Give Discount": assigns a discount / scholarship to one student, with a before → after preview. */
export default function AwardFormModal({ open, form, setForm, onClose, onSubmit }: Props) {
    const pricing = usePricing();
    const { db } = useDb();
    const schemeOf = (id: string) => pricing.schemes.find(s => s.id === id);
    const scheme = schemeOf(form.schemeId);
    const full = scheme?.type === "Full Scholarship";
    const siblings = form.studentId && scheme?.type === "Sibling Discount" ? siblingsOf(form.studentId) : [];
    const studentChoices = useMemo(() => db.students
        .filter(s => s.status === "Active")
        .map(s => ({ value: s.id, label: s.name, pick: `${s.name}--${localPhone(s.phone)}`, hint: `${s.id} · ${db.classes.find(c => c.id === s.classId)?.name || s.classId}` })), [db.students, db.classes]);
    const staffChoices = useMemo(() => employees().map(e => ({ value: e.id, label: e.name, hint: e.role })), [db.teachers, db.staff]);

    const preview = useMemo(() => {
        if (!form.studentId || !scheme) return [];
        const on = form.startDate || todayIso();
        const value = full ? 100 : form.value === "" ? scheme.value : Number(form.value) || 0;
        const draft: Award = {
            id: "PREVIEW", studentId: form.studentId, schemeId: scheme.id, type: scheme.type, mode: full ? "Percentage" : form.mode, value,
            appliesTo: scheme.appliesTo, startDate: on, endDate: "", linkedStaffId: "", note: "", status: "Active", assignedBy: "", assignedAt: "",
        };
        return feeItemsFor(form.studentId).filter(f => !scheme.appliesTo.length || scheme.appliesTo.includes(f.name)).map(f => ({
            fee: f.name, now: priceFor(form.studentId, f.name, on)?.total ?? f.amount,
            after: priceFor(form.studentId, f.name, on, { ...pricing, awards: [draft, ...pricing.awards] })?.total ?? f.amount,
        }));
    }, [form, scheme, full, pricing]);

    const chooseScheme = (schemeId: string) => { const s = schemeOf(schemeId); setForm({ ...form, schemeId, mode: s?.mode || "Percentage", value: "" }); };

    return <Modal
        open={open}
        onClose={onClose}
        title="Give Discount"
        size="wide"
        footer={<>
            <button className="btn btn-cancel" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" form="pe-award" disabled={!form.studentId || !form.schemeId}>Save</button>
        </>}
    >
        <form id="pe-award" className="form-grid clean-form" onSubmit={onSubmit}>
            <div className="field">
                <span>Student <i>*</i></span>
                <SearchSelect value={form.studentId} onChange={value => setForm({ ...form, studentId: value })} choices={studentChoices} placeholder="Select student"/>
            </div>
            <label className="field">
                <span>Discount / Scholarship <i>*</i></span>
                <select value={form.schemeId} onChange={e => chooseScheme(e.target.value)}>
                    <option value="" disabled>Select discount or scholarship</option>
                    {pricing.schemes.filter(s => s.status === "Active").map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
            </label>
            <div className="field">
                <span>Calculation</span>
                <ModeSwitch value={full ? "Percentage" : form.mode} disabled={full} onChange={mode => setForm({ ...form, mode, value: "" })}/>
            </div>
            <label className="field">
                <span>{form.mode === "Fixed" && !full ? "Amount ($)" : "Percentage (%)"}</span>
                <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={form.mode === "Percentage" ? 100 : undefined}
                    disabled={full}
                    value={full ? "100" : form.value}
                    placeholder={scheme && scheme.mode === form.mode ? String(scheme.value) : ""}
                    onChange={e => setForm({ ...form, value: e.target.value })}
                />
            </label>
            {scheme?.type === "Staff Child Discount" && <div className="field full">
                <span>Parent (employee) <i>*</i></span>
                <SearchSelect value={form.linkedStaffId} onChange={value => setForm({ ...form, linkedStaffId: value })} choices={staffChoices} placeholder="Select employee"/>
            </div>}
            {scheme?.type === "Sibling Discount" && form.studentId && <div className={`field full pe-eligibility ${siblings.length ? "ok" : "bad"}`}>
                <Icon name={siblings.length ? "check" : "alert"} size={15}/>
                {siblings.length ? `Siblings: ${siblings.map(s => s.name).join(", ")}` : "No brother or sister with the same parent"}
            </div>}
            <label className="field">
                <span>From <i>*</i></span>
                <input type="date" required value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })}/>
            </label>
            <label className="field">
                <span>To</span>
                <input type="date" min={form.startDate} value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })}/>
            </label>
            <label className="field full">
                <span>Note</span>
                <input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })}/>
            </label>
            {preview.length > 0 && <div className="field full pe-preview">
                {preview.map(p => <div key={p.fee}><span>{p.fee}</span><span>{money(p.now)} → <b>{money(p.after)}</b></span></div>)}
            </div>}
        </form>
    </Modal>;
}
