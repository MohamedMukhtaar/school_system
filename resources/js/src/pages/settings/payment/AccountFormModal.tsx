import { FormEvent } from "react";
import Modal from "../../../components/Modal";
import { ACCOUNT_TYPES } from "../settingsData";
import { longDate, money } from "../settingsKit";

export const EMPTY_ACCOUNT = { number: "", type: "", institution: "", opening: "0" };

export type AccountForm = typeof EMPTY_ACCOUNT;

type Props = {
    open: boolean;
    editing: boolean;
    form: AccountForm;
    setForm: (form: AccountForm) => void;
    onClose: () => void;
    onSubmit: (event: FormEvent) => void;
    /** Save is enabled only when something changed and no save is running. */
    canSave: boolean;
    /** The opening balance is locked once money moved through the account. */
    openingLocked: boolean;
    /** Current database balance of the account (read-only). */
    balance?: number;
    /** When the account was created. */
    createdAt?: string;
};

/** Add / edit a school bank or wallet account. */
export default function AccountFormModal({ open, editing, form, setForm, onClose, onSubmit, canSave, openingLocked, balance, createdAt }: Props) {
    return <Modal
        open={open}
        onClose={onClose}
        title={editing ? "Edit Account" : "Add Account"}
        footer={<>
            <button className="btn btn-cancel" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" form="account-form" disabled={!canSave}>{editing ? "Save Changes" : "Add Account"}</button>
        </>}
    >
        <form id="account-form" className="form-grid clean-form" onSubmit={onSubmit}>
            <label className="field">
                <span>Account No <i>*</i></span>
                <input required value={form.number} onChange={e => setForm({ ...form, number: e.target.value.replace(/[^0-9A-Za-z-]/g, "") })}/>
            </label>
            <label className="field">
                <span>Account Type <i>*</i></span>
                <select required value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                    <option value="" disabled>Select account type</option>
                    {ACCOUNT_TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
            </label>
            <label className="field">
                <span>Institution <i>*</i></span>
                <input required value={form.institution} onChange={e => setForm({ ...form, institution: e.target.value })} placeholder="e.g. Premier Bank"/>
            </label>
            <label className="field">
                <span>Opening Balance</span>
                <input type="number" min={0} step="0.01" value={form.opening} disabled={openingLocked} onChange={e => setForm({ ...form, opening: e.target.value })}/>
            </label>
            <label className="field">
                <span>Balance</span>
                <input readOnly value={money(balance ?? 0)}/>
            </label>
            <label className="field">
                <span>Datetime</span>
                <input readOnly value={longDate(createdAt || new Date().toISOString())}/>
            </label>
        </form>
    </Modal>;
}
