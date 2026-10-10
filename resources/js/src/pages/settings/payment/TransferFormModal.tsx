import { FormEvent } from "react";
import Modal from "../../../components/Modal";
import { money, todayIso } from "../settingsKit";
import { Account, accountLabel } from "../settingsData";

export type TransferForm = { fromId: string; toId: string; amount: string; date: string; note: string };

type Props = {
    open: boolean;
    form: TransferForm;
    setForm: (form: TransferForm) => void;
    onClose: () => void;
    onSubmit: (event: FormEvent) => void;
    /** Active accounts money can move between. */
    active: Account[];
    /** Balance available in the source account. */
    available: number;
    canSave: boolean;
};

/** "New Transfer": moves money from one school account to another. */
export default function TransferFormModal({ open, form, setForm, onClose, onSubmit, active, available, canSave }: Props) {
    const changeFrom = (fromId: string) => setForm({
        ...form,
        fromId,
        toId: form.toId === fromId ? active.find(a => a.id !== fromId)?.id || "" : form.toId,
    });
    return <Modal
        open={open}
        onClose={onClose}
        title="New Transfer"
        footer={<>
            <button className="btn btn-cancel" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" form="transfer-form" disabled={!canSave}>Transfer</button>
        </>}
    >
        <form id="transfer-form" className="form-grid clean-form" onSubmit={onSubmit}>
            <label className="field">
                <span>From Account <i>*</i></span>
                <select required value={form.fromId} onChange={e => changeFrom(e.target.value)}>
                    <option value="" disabled>Select source account</option>
                    {active.map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}
                </select>
                <small className="field-hint">Available: {money(available)}</small>
            </label>
            <label className="field">
                <span>To Account <i>*</i></span>
                <select required value={form.toId} onChange={e => setForm({ ...form, toId: e.target.value })}>
                    <option value="" disabled>Select destination account</option>
                    {active.filter(a => a.id !== form.fromId).map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}
                </select>
            </label>
            <label className="field">
                <span>Amount <i>*</i></span>
                <input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/>
            </label>
            <label className="field">
                <span>Date <i>*</i></span>
                <input required type="date" max={todayIso()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/>
            </label>
            <label className="field full">
                <span>Note</span>
                <input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="Reason for the transfer"/>
            </label>
        </form>
    </Modal>;
}
