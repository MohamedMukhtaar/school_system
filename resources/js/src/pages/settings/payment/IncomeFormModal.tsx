import { FormEvent } from "react";
import DatePicker from "../../../components/DatePicker";
import Modal from "../../../components/Modal";
import SearchSelect from "../../../components/SearchSelect";
import { todayIso } from "../settingsKit";
import { Account, INCOME_CATEGORIES, accountLabel } from "../settingsData";

export type IncomeForm = { accountId: string; category: string; amount: string; date: string; description: string };

type Props = {
    open: boolean;
    form: IncomeForm;
    setForm: (form: IncomeForm) => void;
    onClose: () => void;
    onSubmit: (event: FormEvent) => void;
    /** Active accounts that can receive the income. */
    active: Account[];
    canSave: boolean;
};

/** "Add Income": records income that does not come from student fees. */
export default function IncomeFormModal({ open, form, setForm, onClose, onSubmit, active, canSave }: Props) {
    return <Modal
        open={open}
        onClose={onClose}
        title="Add Income"
        footer={<>
            <button className="btn btn-cancel" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" form="income-form" disabled={!canSave}>Add Income</button>
        </>}
    >
        <form id="income-form" className="form-grid clean-form" onSubmit={onSubmit}>
            <div className="field">
                <span>Receiving Account <i>*</i></span>
                <SearchSelect value={form.accountId} onChange={accountId => setForm({ ...form, accountId })} choices={active.map(a => ({ value: a.id, label: accountLabel(a) }))} placeholder="Select account"/>
            </div>
            <label className="field">
                <span>Category <i>*</i></span>
                <select required value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                    <option value="" disabled>Select category</option>
                    {INCOME_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
            </label>
            <label className="field">
                <span>Amount <i>*</i></span>
                <input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/>
            </label>
            <div className="field">
                <span>Date <i>*</i></span>
                <DatePicker max={todayIso()} value={form.date} onChange={date => setForm({ ...form, date })} ariaLabel="Date"/>
            </div>
            <label className="field full">
                <span>Description</span>
                <input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/>
            </label>
        </form>
    </Modal>;
}
