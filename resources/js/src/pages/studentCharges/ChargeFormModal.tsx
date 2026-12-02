import { FormEvent } from "react";
import DatePicker from "../../components/DatePicker";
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
            {form.target === "level" && <div className="field">
                <span>Level <i>*</i></span>
                <SearchSelect value={form.level} onChange={level => setForm({ ...form, level })} choices={db.levels.map(l => ({ value: String(l.name), label: String(l.name) }))} placeholder="Select level"/>
            </div>}
            {form.target === "class" && <div className="field">
                <span>Class <i>*</i></span>
                <SearchSelect value={form.classId} onChange={classId => setForm({ ...form, classId })} choices={db.classes.map(c => ({ value: c.id, label: c.name }))} placeholder="Select class"/>
            </div>}
            {form.target === "student" && <div className="field">
                <span>Student <i>*</i></span>
                <SearchSelect
                    value={form.studentId}
                    onChange={value => setForm({ ...form, studentId: value })}
                    choices={db.students.filter(s => s.status === "Active").map(s => ({ value: s.id, label: s.name, hint: `${s.id} · ${className(s.id)}` }))}
                    placeholder="Select student"
                />
            </div>}
            <div className="field">
                <span>Fee <i>*</i></span>
                <SearchSelect value={form.fee} onChange={fee => setForm({ ...form, fee })} choices={feeNames.map(n => ({ value: n, label: n }))} placeholder="Select fee"/>
                {fee && <small className="field-hint">{String(fee.frequency)} · price comes from each student's level</small>}
            </div>
            {frequency === "Monthly" && <div className="field">
                <span>Month <i>*</i></span>
                <DatePicker mode="month" value={form.month} onChange={month => setForm({ ...form, month })} ariaLabel="Month"/>
            </div>}
            {frequency === "Termly" && <div className="field">
                <span>Term <i>*</i></span>
                <SearchSelect value={form.term} onChange={term => setForm({ ...form, term })} choices={TERMS.map(t => ({ value: t, label: t }))} placeholder="Select term"/>
            </div>}
            {frequency !== "Monthly" && frequency !== "Termly" && <label className="field">
                <span>Period</span>
                <input value={ACADEMIC_YEAR} readOnly/>
            </label>}
            <div className="field">
                <span>Charge Date <i>*</i></span>
                <DatePicker value={form.date} onChange={date => setForm({ ...form, date })} ariaLabel="Charge Date"/>
            </div>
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
