import { FormEvent } from "react";
import Modal from "../../components/Modal";
import { TaxRule } from "../../lib/pricing";
import { FeeChecks } from "./controls";

export type TaxForm = { name: string; rate: string; mode: TaxRule["mode"]; appliesTo: string[]; status: TaxRule["status"] };

export const emptyTax = (): TaxForm => ({ name: "", rate: "", mode: "" as TaxRule["mode"], appliesTo: [], status: "Active" });

type Props = {
    open: boolean;
    editing: boolean;
    form: TaxForm;
    setForm: (form: TaxForm) => void;
    onClose: () => void;
    onSubmit: (event: FormEvent) => void;
};

/** Add / edit a tax rule. */
export default function TaxFormModal({ open, editing, form, setForm, onClose, onSubmit }: Props) {
    return <Modal
        open={open}
        onClose={onClose}
        title={editing ? "Edit Tax" : "Add Tax"}
        footer={<>
            <button className="btn btn-cancel" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" form="pe-tax">Save</button>
        </>}
    >
        <form id="pe-tax" className="form-grid clean-form" onSubmit={onSubmit}>
            <label className="field">
                <span>Tax Name <i>*</i></span>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/>
            </label>
            <label className="field">
                <span>Rate (%) <i>*</i></span>
                <input type="number" min={0} max={100} step="0.01" required value={form.rate} onChange={e => setForm({ ...form, rate: e.target.value })}/>
            </label>
            <label className="field full">
                <span>Calculation</span>
                <select required value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value as TaxRule["mode"] })}>
                    <option value="" disabled>Select calculation</option>
                    <option value="Exclusive">Added to fee</option>
                    <option value="Inclusive">Included in fee</option>
                </select>
            </label>
            <div className="field full">
                <span>Applies to (none ticked = all fees)</span>
                <FeeChecks value={form.appliesTo} onChange={appliesTo => setForm({ ...form, appliesTo })}/>
            </div>
        </form>
    </Modal>;
}
