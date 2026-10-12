import { FormEvent } from "react";
import Modal from "../../components/Modal";
import { ACADEMIC_YEAR } from "../../lib/schoolData";

export const FREQUENCIES = ["Monthly", "Termly", "Yearly", "One-time"];

export type FeeRow = { id: string; name: string; level: string; academicYear: string; amount: number; frequency: string; required: string; status: string };

export const EMPTY_FEE = { name: "", targetType: "Stage", stage: "", level: "", academicYear: ACADEMIC_YEAR, amount: "", frequency: "", required: "", status: "" };

export type FeeForm = typeof EMPTY_FEE;

type Props = {
    open: boolean;
    editing: boolean;
    form: FeeForm;
    setForm: (form: FeeForm) => void;
    onClose: () => void;
    onSubmit: (event: FormEvent) => void;
    /** Existing fee names, offered as suggestions. */
    names: string[];
    levels: string[];
    stages: string[];
    years: string[];
};

/** Add / edit one fee of the price list. */
export default function FeeFormModal({ open, editing, form, setForm, onClose, onSubmit, names, levels, stages, years }: Props) {
    return <Modal
        open={open}
        onClose={onClose}
        title={editing ? "Edit Fee" : "Add Fee"}
        footer={<>
            <button className="btn btn-cancel" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" form="pe-fee">Save</button>
        </>}
    >
        <form id="pe-fee" className="form-grid clean-form" onSubmit={onSubmit}>
            <label className="field">
                <span>Fee Name <i>*</i></span>
                <input required list="pe-fee-names" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Tuition Fee"/>
                <datalist id="pe-fee-names">{names.map(n => <option key={n} value={n}/>)}</datalist>
            </label>
            <label className="field">
                <span>Apply Fee To <i>*</i></span>
                <select value={form.targetType} disabled={editing} onChange={e => setForm({ ...form, targetType: e.target.value, stage: "", level: "" })}>
                    <option>All Levels</option><option>Stage</option><option>Level</option>
                </select>
            </label>
            {form.targetType === "Stage" ? <label className="field">
                <span>Stage <i>*</i></span>
                <select required value={form.stage} onChange={e => setForm({ ...form, stage: e.target.value })}>
                    <option value="" disabled>Select stage</option>
                    {stages.map(s => <option key={s}>{s}</option>)}
                </select>
            </label> : form.targetType === "Level" ? <label className="field">
                <span>Level <i>*</i></span>
                <select required value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
                    <option value="" disabled>Select level</option>
                    {levels.map(l => <option key={l}>{l}</option>)}
                </select>
            </label> : null}
            <label className="field">
                <span>Amount ($) <i>*</i></span>
                <input type="number" min={0} step="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/>
            </label>
            <label className="field">
                <span>Frequency <i>*</i></span>
                <select required value={form.frequency} onChange={e => setForm({ ...form, frequency: e.target.value })}>
                    <option value="" disabled>Select frequency</option>
                    {FREQUENCIES.map(f => <option key={f}>{f}</option>)}
                </select>
            </label>
            <label className="field">
                <span>Mandatory</span>
                <select required value={form.required} onChange={e => setForm({ ...form, required: e.target.value })}>
                    <option value="" disabled>Select mandatory status</option>
                    <option>Yes</option>
                    <option>No</option>
                </select>
            </label>
            <label className="field">
                <span>Academic Year</span>
                <select value={form.academicYear} disabled>
                    <option value="" disabled>Select academic year</option>
                    {(years.includes(form.academicYear) ? years : [form.academicYear, ...years]).map(y => <option key={y}>{y}</option>)}
                </select>
            </label>
            <label className="field">
                <span>Status</span>
                <select required value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                    <option value="" disabled>Select status</option>
                    <option>Active</option>
                    <option>Inactive</option>
                </select>
            </label>
        </form>
    </Modal>;
}
