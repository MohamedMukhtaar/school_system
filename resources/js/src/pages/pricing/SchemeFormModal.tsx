import { FormEvent } from "react";
import Modal from "../../components/Modal";
import { SCHEME_TYPES, SchemeType, ValueMode } from "../../lib/pricing";
import { FeeChecks, ModeSwitch } from "./controls";

export type SchemeForm = { name: string; type: SchemeType; mode: ValueMode; value: string; appliesTo: string[]; status: "Active" | "Inactive" };

export const EMPTY_SCHEME = { name: "", type: "" as SchemeType, mode: "Percentage" as ValueMode, value: "", appliesTo: [] as string[], status: "Active" as const };

type Props = {
    open: boolean;
    editing: boolean;
    form: SchemeForm;
    setForm: (form: SchemeForm) => void;
    onClose: () => void;
    onSubmit: (event: FormEvent) => void;
};

/** Add / edit a discount or scholarship rule. */
export default function SchemeFormModal({ open, editing, form, setForm, onClose, onSubmit }: Props) {
    const full = form.type === "Full Scholarship";
    const changeType = (type: SchemeType) => setForm({
        ...form,
        type,
        mode: type === "Full Scholarship" ? "Percentage" : type === "Fixed Discount" ? "Fixed" : form.mode,
        value: type === "Full Scholarship" ? "100" : form.value,
    });
    return <Modal
        open={open}
        onClose={onClose}
        title={editing ? "Edit Discount" : "Add Discount"}
        footer={<>
            <button className="btn btn-cancel" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" form="pe-scheme">Save</button>
        </>}
    >
        <form id="pe-scheme" className="form-grid clean-form" onSubmit={onSubmit}>
            <label className="field full">
                <span>Name <i>*</i></span>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/>
            </label>
            <label className="field full">
                <span>Type <i>*</i></span>
                <select required value={form.type} onChange={e => changeType(e.target.value as SchemeType)}>
                    <option value="" disabled>Select type</option>
                    {SCHEME_TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
            </label>
            <div className="field">
                <span>Calculation <i>*</i></span>
                <ModeSwitch value={form.mode} disabled={full} onChange={mode => setForm({ ...form, mode })}/>
            </div>
            <label className="field">
                <span>{form.mode === "Fixed" ? "Amount ($)" : "Percentage (%)"} <i>*</i></span>
                <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={form.mode === "Percentage" ? 100 : undefined}
                    disabled={full}
                    value={form.value}
                    onChange={e => setForm({ ...form, value: e.target.value })}
                />
            </label>
            <div className="field full">
                <span>Applies to (none ticked = all fees)</span>
                <FeeChecks value={form.appliesTo} onChange={appliesTo => setForm({ ...form, appliesTo })}/>
            </div>
        </form>
    </Modal>;
}
