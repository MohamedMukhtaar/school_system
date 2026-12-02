import { FormEvent } from "react";
import DatePicker from "../../../components/DatePicker";
import Modal from "../../../components/Modal";
import SearchSelect from "../../../components/SearchSelect";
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
            <div className="field">
                <span>From Account <i>*</i></span>
                <SearchSelect value={form.fromId} onChange={changeFrom} choices={active.map(a => ({ value: a.id, label: accountLabel(a) }))} placeholder="Select source account"/>
                <small className="field-hint">Available: {money(available)}</small>
            </div>
            <div className="field">
                <span>To Account <i>*</i></span>
                <SearchSelect value={form.toId} onChange={toId => setForm({ ...form, toId })} choices={active.filter(a => a.id !== form.fromId).map(a => ({ value: a.id, label: accountLabel(a) }))} placeholder="Select destination account"/>
            </div>
            <label className="field">
                <span>Amount <i>*</i></span>
                <input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/>
            </label>
            <div className="field">
                <span>Date <i>*</i></span>
                <DatePicker max={todayIso()} value={form.date} onChange={date => setForm({ ...form, date })} ariaLabel="Date"/>
            </div>
            <label className="field full">
                <span>Note</span>
                <input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="Reason for the transfer"/>
            </label>
        </form>
    </Modal>;
}
