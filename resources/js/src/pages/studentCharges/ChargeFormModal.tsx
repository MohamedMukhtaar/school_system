import { FormEvent } from "react";
import Modal from "../../components/Modal";
import SearchSelect from "../../components/SearchSelect";
import { ACADEMIC_YEAR, TERMS } from "../../lib/schoolData";
import { periodLabel } from "../../lib/studentAccount";
import { ChargeForm, Db, money, TARGETS } from "./helpers";
import { ChargePlan } from "./useChargePlan";

type Props = {
    open: boolean;
    onClose: () => void;
    db: Db;
    form: ChargeForm;
    setForm: (form: ChargeForm) => void;
    plan: ChargePlan;
    period: string;
    frequency: string;
    feeNames: string[];
    saving: boolean;
    onSubmit: (event: FormEvent) => void;
    className: (studentId: string) => string;
};

/** "Charge Students" dialog: choose who, which fee and which period, with a live preview of the result. */
export default function ChargeFormModal({ open, onClose, db, form, setForm, plan, period, frequency, feeNames, saving, onSubmit, className }: Props) {
    const fee = db.feeStructure.find(f => f.name === form.fee);
    const footer = <>
        <button className="btn btn-cancel" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" form="charge-form" disabled={saving || !plan.charge.length}>
            Post {plan.charge.length || ""} Charge{plan.charge.length === 1 ? "" : "s"}
        </button>
    </>;

    return <Modal open={open} onClose={onClose} title="Charge Students" size="wide" footer={footer}>
        <form id="charge-form" className="form-grid clean-form" onSubmit={onSubmit}>
            <div className="field full">
                <span>Charge to</span>
                <div className="charge-targets" role="radiogroup">
                    {TARGETS.map(t => <button
                        type="button"
                        key={t.id}
                        role="radio"
                        aria-checked={form.target === t.id}
                        className={form.target === t.id ? "active" : ""}
                        onClick={() => setForm({ ...form, target: t.id })}
                    >{t.label}</button>)}
                </div>
            </div>
            {form.target === "level" && <label className="field">
                <span>Level <i>*</i></span>
                <select required value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
                    <option value="" disabled>Select level</option>
                    {db.levels.map(l => <option key={l.id}>{String(l.name)}</option>)}
                </select>
            </label>}
            {form.target === "class" && <label className="field">
                <span>Class <i>*</i></span>
                <select required value={form.classId} onChange={e => setForm({ ...form, classId: e.target.value })}>
                    <option value="" disabled>Select class</option>
                    {db.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
            </label>}
            {form.target === "student" && <div className="field">
                <span>Student <i>*</i></span>
                <SearchSelect
                    value={form.studentId}
                    onChange={value => setForm({ ...form, studentId: value })}
                    choices={db.students.filter(s => s.status === "Active").map(s => ({ value: s.id, label: s.name, hint: `${s.id} · ${className(s.id)}` }))}
                    placeholder="Select student"
                />
            </div>}
            <label className="field">
                <span>Fee <i>*</i></span>
                <select required value={form.fee} onChange={e => setForm({ ...form, fee: e.target.value })}>
                    <option value="" disabled>Select fee</option>
                    {feeNames.map(n => <option key={n}>{n}</option>)}
                </select>
                {fee && <small className="field-hint">{String(fee.frequency)} · price comes from each student's level</small>}
            </label>
            {frequency === "Monthly" && <label className="field">
                <span>Month <i>*</i></span>
                <input type="month" required value={form.month} onChange={e => setForm({ ...form, month: e.target.value })}/>
            </label>}
            {frequency === "Termly" && <label className="field">
                <span>Term <i>*</i></span>
                <select required value={form.term} onChange={e => setForm({ ...form, term: e.target.value })}>
                    <option value="" disabled>Select term</option>
                    {TERMS.map(t => <option key={t}>{t}</option>)}
                </select>
            </label>}
            {frequency !== "Monthly" && frequency !== "Termly" && <label className="field">
                <span>Period</span>
                <input value={ACADEMIC_YEAR} readOnly/>
            </label>}
            <label className="field">
                <span>Charge Date <i>*</i></span>
                <input type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/>
            </label>
            <label className="field full">
                <span>Note</span>
                <input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })}/>
            </label>
            <div className="field full charge-preview">
                <div><b>{plan.charge.length}</b><span>to charge</span></div>
                <div><b>{money(plan.charge.reduce((a, p) => a + p.amount - p.discount + p.tax, 0))}</b><span>total</span></div>
                <div className={plan.duplicate ? "warn" : ""}><b>{plan.duplicate}</b><span>already charged ({periodLabel(period)})</span></div>
                {plan.noPrice > 0 && <div className="warn"><b>{plan.noPrice}</b><span>no price for their level</span></div>}
            </div>
        </form>
    </Modal>;
}
