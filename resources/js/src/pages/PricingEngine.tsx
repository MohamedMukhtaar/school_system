import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { settle } from "../lib/remote";
import Icon from "../components/Icon";
import Modal from "../components/Modal";
import SearchSelect from "../components/SearchSelect";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import { IRootState } from "../store";
import { usePermission } from "../hooks/usePermission";
import { ACADEMIC_YEAR, BILLED_MONTHS, collectionApi, nextId, useDb } from "../lib/schoolData";
import DeleteDialog from "../components/DeleteDialog";
import { useSearchParams } from "react-router-dom";
import {
    Actor, Award, Policy, SCHEME_TYPES, Scheme, SchemeType, TaxRule, ValueMode,
    assignDiscount, describeValue, employees, endDiscount, feeItemsFor, feeNames, priceFor, saveScheme, savePolicy, saveTax, siblingsOf, usePricing,
} from "../lib/pricing";
import { SettingsHead, SettingsTabs, Tag, Toggle, longDate, money, todayIso } from "./settings/settingsKit";

type Tab = "fees" | "schemes" | "students" | "tax" | "calculator";
const TABS: { id: Tab; label: string }[] = [
    { id: "fees", label: "Fee Structure" },
    { id: "schemes", label: "Discounts & Scholarships" },
    { id: "students", label: "Student Discounts" },
    { id: "tax", label: "Tax Rules" },
    { id: "calculator", label: "Fee Calculator" },
];
const scope = (fees: string[]) => fees.length ? fees.join(", ") : "All fees";
/** Shows the outcome of a save (the database answers asynchronously); resolves to the error, if any. */
const report = async (result: string | null | Promise<string | null>, success: string) => { const error = await result; if (error) toast.error(error); else toast.success(success); return error; };

/** Admin may do everything; otherwise "manage pricing" gives discounts to students and "edit pricing" changes rules and tax. */
function useActor(): Actor {
    const user = useSelector((state: IRootState) => state.auth.user);
    const { hasPermission } = usePermission();
    const admin = !!user?.roles?.some(role => role.name.toLowerCase() === "admin");
    return { name: user?.name || "Admin", canAssign: admin || hasPermission("manage pricing"), canConfigure: admin || hasPermission("edit pricing") };
}

/** Percentage / Fixed switch used in the rule and student forms. */
function ModeSwitch({ value, onChange, disabled }: { value: ValueMode; onChange: (mode: ValueMode) => void; disabled?: boolean }) {
    return <div className="pe-mode" role="radiogroup">{(["Percentage", "Fixed"] as ValueMode[]).map(mode => <button type="button" key={mode} role="radio" aria-checked={value === mode} disabled={disabled} className={value === mode ? "active" : ""} onClick={() => onChange(mode)}>{mode === "Percentage" ? "Percentage (%)" : "Fixed ($)"}</button>)}</div>;
}

function FeeChecks({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
    return <div className="pe-chips">{feeNames().map(fee => <label key={fee} className="set-check"><input type="checkbox" checked={value.includes(fee)} onChange={e => onChange(e.target.checked ? [...value, fee] : value.filter(f => f !== fee))}/> {fee}</label>)}</div>;
}

/* ===================================================================== Fee structure (one price list per level) */

const FREQUENCIES = ["Monthly", "Termly", "Yearly", "One-time"];
type FeeRow = { id: string; name: string; level: string; academicYear: string; amount: number; frequency: string; required: string; status: string };
const EMPTY_FEE = { name: "", level: "", academicYear: ACADEMIC_YEAR, amount: "", frequency: "Monthly", required: "Yes", status: "Active" };

function FeeStructureTab({ actor }: { actor: Actor }) {
    const { db } = useDb();
    const view = useRef<FeeRow[]>([]);
    const [level, setLevel] = useState("");
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<FeeRow | null>(null);
    const [deleting, setDeleting] = useState<FeeRow | null>(null);
    const [form, setForm] = useState(EMPTY_FEE);
    const levels = db.levels.map(l => String(l.name));
    const years = db.academicYears.map(y => String(y.id));
    const rows: FeeRow[] = db.feeStructure.map(f => ({ id: f.id, name: String(f.name), level: String(f.level), academicYear: String(f.academicYear || ""), amount: Number(f.amount) || 0, frequency: String(f.frequency || ""), required: String(f.required || "Yes"), status: String(f.status || "Active") }));
    const shown = rows.filter(r => !level || r.level === level);
    // what one student of a level is charged for the term (mandatory, active fees)
    const termTotal = (lvl: string) => rows.filter(r => r.level === lvl && r.required === "Yes" && r.status === "Active" && r.academicYear === ACADEMIC_YEAR).reduce((a, r) => a + r.amount * (r.frequency === "Monthly" ? BILLED_MONTHS : 1), 0);

    const openForm = (row: FeeRow | null) => { setEditing(row); setForm(row ? { name: row.name, level: row.level, academicYear: row.academicYear || ACADEMIC_YEAR, amount: String(row.amount), frequency: row.frequency, required: row.required, status: row.status } : { ...EMPTY_FEE, level: level || levels[0] || "" }); setOpen(true); };
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!actor.canConfigure) return void toast.error("You are not allowed to change fees");
        const name = form.name.trim(), amount = Number(form.amount);
        if (!name || !form.level) return void toast.error("Fee name and level are required");
        if (!(amount >= 0) || form.amount === "") return void toast.error("Enter a valid amount");
        if (rows.some(r => r.id !== editing?.id && r.name.toLowerCase() === name.toLowerCase() && r.level === form.level && r.academicYear === form.academicYear)) return void toast.error(`${name} already exists for ${form.level} in ${form.academicYear}`);
        const record = { name, level: form.level, academicYear: form.academicYear, amount, frequency: form.frequency, required: form.required, status: form.status };
        const api = collectionApi("feeStructure");
        const saved = editing ? api.update({ ...db.feeStructure.find(f => f.id === editing.id)!, ...record }) : api.add({ id: nextId("FEE-", db.feeStructure as { id: string }[]), ...record });
        if (!await settle(saved, editing ? "Fee updated" : "Fee added")) return;
        setOpen(false);
    };
    const used = (row: FeeRow) => db.feePayments.some(p => p.feeType === row.name && db.classes.find(c => c.id === db.students.find(s => s.id === p.studentId)?.classId)?.level === row.level);

    const columns: Column<FeeRow>[] = [
        { key: "level", header: "Level", render: r => <b className="text-title">{r.level}</b> },
        { key: "name", header: "Fee" },
        { key: "amount", header: "Amount", align: "right", value: r => r.amount, render: r => money(r.amount) },
        { key: "frequency", header: "Frequency" },
        { key: "required", header: "Mandatory" },
        { key: "academicYear", header: "Academic Year" },
        { key: "status", header: "Status", render: r => <Tag value={r.status.toUpperCase()}/> },
    ];
    return <>
        <SettingsHead title="Fee Structure" subtitle="" sheet={() => sheetFromColumns(columns, view.current)}>
            {actor.canConfigure && <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Fee</button>}
        </SettingsHead>
        <div className="pe-levels">{levels.map(l => <button key={l} type="button" className={level === l ? "active" : ""} onClick={() => setLevel(level === l ? "" : l)}><b>{l}</b><span>{money(termTotal(l))} per term</span></button>)}</div>
        <DataTable rows={shown} columns={columns} title="Fee Structure" viewRef={view} selectable={false} searchPlaceholder="Search fees" initialSort={{ key: "level", dir: "asc" }}
            filters={<select value={level} onChange={e => setLevel(e.target.value)} aria-label="Level"><option value="">All levels</option>{levels.map(l => <option key={l}>{l}</option>)}</select>}
            actions={r => actor.canConfigure ? <><button title="Edit" onClick={() => openForm(r)}><Icon name="edit" size={15}/></button><button title="Delete" className="danger" onClick={() => setDeleting(r)}><Icon name="delete" size={15}/></button></> : null}/>
        <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Fee" : "Add Fee"} footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="pe-fee">Save</button></>}>
            <form id="pe-fee" className="form-grid clean-form" onSubmit={submit}>
                <label className="field"><span>Fee Name <i>*</i></span><input required list="pe-fee-names" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Tuition Fee"/><datalist id="pe-fee-names">{[...new Set(rows.map(r => r.name))].map(n => <option key={n} value={n}/>)}</datalist></label>
                <label className="field"><span>Level <i>*</i></span><select required value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>{levels.map(l => <option key={l}>{l}</option>)}</select></label>
                <label className="field"><span>Amount ($) <i>*</i></span><input type="number" min={0} step="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/></label>
                <label className="field"><span>Frequency <i>*</i></span><select value={form.frequency} onChange={e => setForm({ ...form, frequency: e.target.value })}>{FREQUENCIES.map(f => <option key={f}>{f}</option>)}</select></label>
                <label className="field"><span>Mandatory</span><select value={form.required} onChange={e => setForm({ ...form, required: e.target.value })}><option>Yes</option><option>No</option></select></label>
                <label className="field"><span>Academic Year</span><select value={form.academicYear} onChange={e => setForm({ ...form, academicYear: e.target.value })}>{(years.includes(form.academicYear) ? years : [form.academicYear, ...years]).map(y => <option key={y}>{y}</option>)}</select></label>
                <label className="field"><span>Status</span><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}><option>Active</option><option>Inactive</option></select></label>
            </form>
        </Modal>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete Fee" message={`Delete ${deleting?.name || "this fee"} for ${deleting?.level || ""}?`}
            blocked={deleting && used(deleting) ? "Payments have been received for this fee. Set it to Inactive instead." : null}
            onDelete={async reason => { if (!deleting) return; if (await settle(collectionApi("feeStructure").removeMany([deleting.id], reason), "Fee deleted")) setDeleting(null); }}/>
    </>;
}

/* ===================================================================== Discount & scholarship rules */

const EMPTY_SCHEME = { name: "", type: "Percentage Discount" as SchemeType, mode: "Percentage" as ValueMode, value: "10", appliesTo: [] as string[], status: "Active" as const };

function SchemesTab({ actor }: { actor: Actor }) {
    const pricing = usePricing();
    const view = useRef<Scheme[]>([]);
    const [editing, setEditing] = useState<Scheme | null>(null);
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState<{ name: string; type: SchemeType; mode: ValueMode; value: string; appliesTo: string[]; status: "Active" | "Inactive" }>(EMPTY_SCHEME);
    const full = form.type === "Full Scholarship";
    const inUse = (id: string) => pricing.awards.filter(a => a.schemeId === id && a.status === "Active").length;
    const openForm = (scheme: Scheme | null) => { setEditing(scheme); setForm(scheme ? { name: scheme.name, type: scheme.type, mode: scheme.mode, value: String(scheme.value), appliesTo: scheme.appliesTo, status: scheme.status } : EMPTY_SCHEME); setOpen(true); };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        void report(saveScheme(actor, { id: editing?.id, name: form.name, type: form.type, mode: form.mode, value: Number(form.value), appliesTo: form.appliesTo, status: form.status }), editing ? "Discount updated" : "Discount added").then(error => { if (!error) setOpen(false); });
    };
    const columns: Column<Scheme>[] = [
        { key: "name", header: "Name", render: s => <b className="text-title">{s.name}</b> },
        { key: "type", header: "Type" },
        { key: "mode", header: "Calculation", value: s => s.mode },
        { key: "value", header: "Value", value: s => describeValue(s.mode, s.value) },
        { key: "appliesTo", header: "Applies To", value: s => scope(s.appliesTo) },
        { key: "students", header: "Students", value: s => inUse(s.id) },
        { key: "status", header: "Status", render: s => <Toggle on={s.status === "Active"} disabled={!actor.canConfigure} label={`${s.name} active`} onChange={on => report(saveScheme(actor, { ...s, status: on ? "Active" : "Inactive" }), on ? "Discount activated" : "Discount deactivated")}/> },
    ];
    return <>
        <SettingsHead title="Discounts & Scholarships" subtitle="" sheet={() => sheetFromColumns(columns, view.current)}>
            {actor.canConfigure && <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Discount</button>}
        </SettingsHead>
        <DataTable rows={pricing.schemes} columns={columns} title="Discounts & Scholarships" viewRef={view} selectable={false}
            actions={s => actor.canConfigure ? <button title="Edit" onClick={() => openForm(s)}><Icon name="edit" size={15}/></button> : null}/>
        <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Discount" : "Add Discount"} footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="pe-scheme">Save</button></>}>
            <form id="pe-scheme" className="form-grid clean-form" onSubmit={submit}>
                <label className="field full"><span>Name <i>*</i></span><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>
                <label className="field full"><span>Type <i>*</i></span><select value={form.type} onChange={e => { const type = e.target.value as SchemeType; setForm({ ...form, type, mode: type === "Full Scholarship" ? "Percentage" : type === "Fixed Discount" ? "Fixed" : form.mode, value: type === "Full Scholarship" ? "100" : form.value }); }}>{SCHEME_TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
                <div className="field"><span>Calculation <i>*</i></span><ModeSwitch value={form.mode} disabled={full} onChange={mode => setForm({ ...form, mode })}/></div>
                <label className="field"><span>{form.mode === "Fixed" ? "Amount ($)" : "Percentage (%)"} <i>*</i></span><input type="number" step="0.01" min="0.01" max={form.mode === "Percentage" ? 100 : undefined} disabled={full} value={form.value} onChange={e => setForm({ ...form, value: e.target.value })}/></label>
                <div className="field full"><span>Applies to (none ticked = all fees)</span><FeeChecks value={form.appliesTo} onChange={appliesTo => setForm({ ...form, appliesTo })}/></div>
            </form>
        </Modal>
    </>;
}

/* ===================================================================== Student discounts */

function StudentsTab({ actor }: { actor: Actor }) {
    const pricing = usePricing();
    const { db } = useDb();
    const view = useRef<Award[]>([]);
    const [status, setStatus] = useState("Active");
    const [open, setOpen] = useState(false);
    const [ending, setEnding] = useState<Award | null>(null);
    const blank = () => ({ studentId: "", schemeId: pricing.schemes.find(s => s.status === "Active")?.id || "", mode: "Percentage" as ValueMode, value: "", linkedStaffId: "", startDate: todayIso(), endDate: "", note: "" });
    const [form, setForm] = useState(blank);

    const student = (id: string) => db.students.find(s => s.id === id);
    const className = (id: string) => db.classes.find(c => c.id === student(id)?.classId)?.name || "—";
    const schemeOf = (id: string) => pricing.schemes.find(s => s.id === id);
    const scheme = schemeOf(form.schemeId);
    const full = scheme?.type === "Full Scholarship";
    const siblings = form.studentId && scheme?.type === "Sibling Discount" ? siblingsOf(form.studentId) : [];
    const studentChoices = useMemo(() => db.students.filter(s => s.status === "Active").map(s => ({ value: s.id, label: s.name, hint: `${s.id} · ${db.classes.find(c => c.id === s.classId)?.name || s.classId}` })), [db.students, db.classes]);
    const staffChoices = useMemo(() => employees().map(e => ({ value: e.id, label: e.name, hint: e.role })), [db.teachers, db.staff]);

    const preview = useMemo(() => {
        if (!form.studentId || !scheme) return [];
        const on = form.startDate || todayIso();
        const value = full ? 100 : form.value === "" ? scheme.value : Number(form.value) || 0;
        const draft: Award = { id: "PREVIEW", studentId: form.studentId, schemeId: scheme.id, type: scheme.type, mode: full ? "Percentage" : form.mode, value, appliesTo: scheme.appliesTo, startDate: on, endDate: "", linkedStaffId: "", note: "", status: "Active", assignedBy: "", assignedAt: "" };
        return feeItemsFor(form.studentId).filter(f => !scheme.appliesTo.length || scheme.appliesTo.includes(f.name)).map(f => ({
            fee: f.name, now: priceFor(form.studentId, f.name, on)?.total ?? f.amount,
            after: priceFor(form.studentId, f.name, on, { ...pricing, awards: [draft, ...pricing.awards] })?.total ?? f.amount,
        }));
    }, [form, scheme, full, pricing]);

    const chooseScheme = (schemeId: string) => { const s = schemeOf(schemeId); setForm({ ...form, schemeId, mode: s?.mode || "Percentage", value: "" }); };
    const openNew = () => { const next = blank(); setForm({ ...next, mode: schemeOf(next.schemeId)?.mode || "Percentage" }); setOpen(true); };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        void report(assignDiscount(actor, { studentId: form.studentId, schemeId: form.schemeId, mode: form.mode, value: form.value === "" ? undefined : Number(form.value), linkedStaffId: form.linkedStaffId, startDate: form.startDate, endDate: form.endDate, note: form.note }), "Discount given")
            .then(error => { if (!error) { setOpen(false); setStatus("Active"); } });
    };

    const rows = pricing.awards.filter(a => !status || a.status === status);
    const columns: Column<Award>[] = [
        { key: "id", header: "Ref" },
        { key: "student", header: "Student", value: a => student(a.studentId)?.name || a.studentId, render: a => <b className="text-title">{student(a.studentId)?.name || a.studentId}</b> },
        { key: "class", header: "Class", value: a => className(a.studentId) },
        { key: "discount", header: "Discount", value: a => schemeOf(a.schemeId)?.name || a.type },
        { key: "value", header: "Value", value: a => describeValue(a.mode, a.value) },
        { key: "appliesTo", header: "Applies To", value: a => scope(a.appliesTo) },
        { key: "from", header: "From", value: a => a.startDate, render: a => longDate(a.startDate) },
        { key: "to", header: "To", value: a => a.endDate, render: a => a.endDate ? longDate(a.endDate) : "—" },
        { key: "assignedBy", header: "Given By" },
        { key: "status", header: "Status", render: a => <Tag value={a.status.toUpperCase()}/> },
    ];

    return <>
        <SettingsHead title="Student Discounts" subtitle="" sheet={() => sheetFromColumns(columns, view.current)}>
            {actor.canAssign && <button className="btn btn-primary" onClick={openNew}><Icon name="plus" size={16}/> Give Discount</button>}
        </SettingsHead>
        <DataTable rows={rows} columns={columns} title="Student Discounts" viewRef={view} selectable={false} searchPlaceholder="Search student or discount" emptyText="No student discounts."
            filters={<select value={status} onChange={e => setStatus(e.target.value)} aria-label="Status"><option value="">All</option><option>Active</option><option>Ended</option></select>}
            actions={a => actor.canAssign && a.status === "Active" ? <button title="End discount" className="danger" onClick={() => setEnding(a)}><Icon name="close" size={15}/></button> : null}/>

        <Modal open={open} onClose={() => setOpen(false)} title="Give Discount" size="wide" footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="pe-award" disabled={!form.studentId || !form.schemeId}>Save</button></>}>
            <form id="pe-award" className="form-grid clean-form" onSubmit={submit}>
                <div className="field"><span>Student <i>*</i></span><SearchSelect value={form.studentId} onChange={value => setForm({ ...form, studentId: value })} choices={studentChoices} placeholder="Select student"/></div>
                <label className="field"><span>Discount / Scholarship <i>*</i></span><select value={form.schemeId} onChange={e => chooseScheme(e.target.value)}>{pricing.schemes.filter(s => s.status === "Active").map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                <div className="field"><span>Calculation</span><ModeSwitch value={full ? "Percentage" : form.mode} disabled={full} onChange={mode => setForm({ ...form, mode, value: "" })}/></div>
                <label className="field"><span>{form.mode === "Fixed" && !full ? "Amount ($)" : "Percentage (%)"}</span><input type="number" step="0.01" min="0.01" max={form.mode === "Percentage" ? 100 : undefined} disabled={full} value={full ? "100" : form.value} placeholder={scheme && scheme.mode === form.mode ? String(scheme.value) : ""} onChange={e => setForm({ ...form, value: e.target.value })}/></label>
                {scheme?.type === "Staff Child Discount" && <div className="field full"><span>Parent (employee) <i>*</i></span><SearchSelect value={form.linkedStaffId} onChange={value => setForm({ ...form, linkedStaffId: value })} choices={staffChoices} placeholder="Select employee"/></div>}
                {scheme?.type === "Sibling Discount" && form.studentId && <div className={`field full pe-eligibility ${siblings.length ? "ok" : "bad"}`}><Icon name={siblings.length ? "check" : "alert"} size={15}/>{siblings.length ? `Siblings: ${siblings.map(s => s.name).join(", ")}` : "No brother or sister with the same parent"}</div>}
                <label className="field"><span>From <i>*</i></span><input type="date" required value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })}/></label>
                <label className="field"><span>To</span><input type="date" min={form.startDate} value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })}/></label>
                <label className="field full"><span>Note</span><input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })}/></label>
                {preview.length > 0 && <div className="field full pe-preview">{preview.map(p => <div key={p.fee}><span>{p.fee}</span><span>{money(p.now)} → <b>{money(p.after)}</b></span></div>)}</div>}
            </form>
        </Modal>

        <Modal variant="confirm" open={!!ending} onClose={() => setEnding(null)} title="End Discount" subtitle={ending ? `Stop ${schemeOf(ending.schemeId)?.name || ending.type} for ${student(ending.studentId)?.name || ""} from today?` : ""}
            footer={<><button className="btn btn-cancel" onClick={() => setEnding(null)}>Cancel</button><button className="btn btn-delete-confirm" onClick={() => { if (!ending) return; void report(endDiscount(actor, ending.id), "Discount ended").then(error => { if (!error) setEnding(null); }); }}>End Discount</button></>}><></></Modal>
    </>;
}

/* ===================================================================== Tax */

function TaxTab({ actor }: { actor: Actor }) {
    const pricing = usePricing();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<TaxRule | null>(null);
    const [form, setForm] = useState({ name: "", rate: "5", mode: "Exclusive" as TaxRule["mode"], appliesTo: [] as string[], status: "Active" as TaxRule["status"] });
    const [policy, setPolicy] = useState<Policy>(pricing.policy);
    const policyDirty = JSON.stringify(policy) !== JSON.stringify(pricing.policy);
    const savedPolicy = JSON.stringify(pricing.policy);
    useEffect(() => { setPolicy(pricing.policy); }, [savedPolicy]); // eslint-disable-line react-hooks/exhaustive-deps
    const openForm = (rule: TaxRule | null) => { setEditing(rule); setForm(rule ? { name: rule.name, rate: String(rule.rate), mode: rule.mode, appliesTo: rule.appliesTo, status: rule.status } : { name: "", rate: "5", mode: "Exclusive", appliesTo: [], status: "Active" }); setOpen(true); };
    const submit = (event: FormEvent) => { event.preventDefault(); void report(saveTax(actor, { id: editing?.id, name: form.name, rate: Number(form.rate), mode: form.mode, appliesTo: form.appliesTo, status: form.status }), editing ? "Tax updated" : "Tax added").then(error => { if (!error) setOpen(false); }); };
    const columns: Column<TaxRule>[] = [
        { key: "name", header: "Tax", render: t => <b className="text-title">{t.name}</b> },
        { key: "rate", header: "Rate", value: t => `${t.rate}%` },
        { key: "mode", header: "Calculation", value: t => t.mode === "Exclusive" ? "Added to fee" : "Included in fee" },
        { key: "appliesTo", header: "Applies To", value: t => scope(t.appliesTo) },
        { key: "status", header: "Status", render: t => <Toggle on={t.status === "Active"} disabled={!actor.canConfigure} label={`${t.name} active`} onChange={on => report(saveTax(actor, { ...t, status: on ? "Active" : "Inactive" }), on ? "Tax activated" : "Tax deactivated")}/> },
    ];
    return <>
        <SettingsHead title="Tax" subtitle="">
            {actor.canConfigure && <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Tax</button>}
        </SettingsHead>
        <DataTable rows={pricing.taxes} columns={columns} title="Tax" selectable={false} emptyText="No tax added."
            actions={t => actor.canConfigure ? <button title="Edit" onClick={() => openForm(t)}><Icon name="edit" size={15}/></button> : null}/>

        <section className="set-card pe-policy">
            <h3><Icon name="settings" size={18}/> Discount Limits</h3>
            <div className="set-card-body">
                <div className="pe-policy-row"><Toggle tone="orange" disabled={!actor.canConfigure} on={policy.allowStacking} onChange={on => setPolicy({ ...policy, allowStacking: on })} label="Allow more than one discount per fee"/><b>Allow more than one discount per fee</b></div>
                <div className="pe-policy-row"><input type="number" min={1} max={100} disabled={!actor.canConfigure} value={policy.maxCombinedPercent} onChange={e => setPolicy({ ...policy, maxCombinedPercent: Number(e.target.value) })} aria-label="Maximum total discount"/><b>Maximum total discount (%)</b></div>
            </div>
            {actor.canConfigure && <div className="set-card-foot"><button className="btn btn-primary" disabled={!policyDirty} onClick={() => report(savePolicy(actor, policy), "Discount limits saved")}>Save</button></div>}
        </section>

        <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Tax" : "Add Tax"} footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="pe-tax">Save</button></>}>
            <form id="pe-tax" className="form-grid clean-form" onSubmit={submit}>
                <label className="field"><span>Tax Name <i>*</i></span><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>
                <label className="field"><span>Rate (%) <i>*</i></span><input type="number" min={0} max={100} step="0.01" required value={form.rate} onChange={e => setForm({ ...form, rate: e.target.value })}/></label>
                <label className="field full"><span>Calculation</span><select value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value as TaxRule["mode"] })}><option value="Exclusive">Added to fee</option><option value="Inclusive">Included in fee</option></select></label>
                <div className="field full"><span>Applies to (none ticked = all fees)</span><FeeChecks value={form.appliesTo} onChange={appliesTo => setForm({ ...form, appliesTo })}/></div>
            </form>
        </Modal>
    </>;
}

/* ===================================================================== Fee calculator */

function CalculatorTab() {
    const pricing = usePricing();
    const { db } = useDb();
    const [studentId, setStudentId] = useState("");
    const [on, setOn] = useState(todayIso());
    const choices = useMemo(() => db.students.map(s => ({ value: s.id, label: s.name, hint: `${s.id} · ${db.classes.find(c => c.id === s.classId)?.name || s.classId}` })), [db.students, db.classes]);
    const quotes = studentId ? feeItemsFor(studentId).map(f => priceFor(studentId, f.name, on, pricing)!).filter(Boolean) : [];
    const sum = (key: "base" | "discount" | "tax" | "total") => quotes.reduce((total, q) => total + q[key], 0);
    return <>
        <SettingsHead title="Fee Calculator" subtitle=""/>
        <section className="set-card"><div className="set-card-body pe-calc-pick">
            <div className="field"><span>Student</span><SearchSelect value={studentId} onChange={setStudentId} choices={choices} placeholder="Select student"/></div>
            <label className="field"><span>Date</span><input type="date" value={on} onChange={e => setOn(e.target.value)}/></label>
        </div></section>
        {studentId && <section className="panel template-datatable pe-calc"><div className="table-wrap"><table>
            <thead><tr><th>Fee</th><th>Frequency</th><th>Base</th><th>Discount</th><th>Tax</th><th>Total</th></tr></thead>
            <tbody>
                {quotes.map(q => <tr key={q.fee}><td><b className="text-title">{q.fee}</b></td><td>{q.frequency}</td><td>{money(q.base)}</td><td>{q.discount ? `− ${money(q.discount)}` : "—"}</td><td>{q.tax ? money(q.tax) : "—"}</td><td><b className="text-title">{money(q.total)}</b></td></tr>)}
                {!quotes.length && <tr><td colSpan={6} className="dt-empty"><b>No fees set for this student's level.</b></td></tr>}
            </tbody>
            {quotes.length > 0 && <tfoot><tr className="set-total"><td colSpan={2}>Total</td><td>{money(sum("base"))}</td><td>− {money(sum("discount"))}</td><td>{money(sum("tax"))}</td><td>{money(sum("total"))}</td></tr></tfoot>}
        </table></div></section>}
    </>;
}

/** Pricing Engine: discount & scholarship rules, student discounts, tax and a fee calculator. */
export default function PricingEngine() {
    const [params] = useSearchParams();
    const [tab, setTab] = useState<Tab>(TABS.some(t => t.id === params.get("tab")) ? params.get("tab") as Tab : "fees");
    const actor = useActor();
    return <>
        <div className="breadcrumb settings-breadcrumb"><span>Dashboard</span><span>›</span><b>Pricing Engine</b></div>
        <section className="settings-shell panel pe-shell">
            <h1>Pricing Engine</h1>
            <div className="settings-content set-page">
                <SettingsTabs tabs={TABS} active={tab} onChange={setTab}/>
                {tab === "fees" && <FeeStructureTab actor={actor}/>}
                {tab === "schemes" && <SchemesTab actor={actor}/>}
                {tab === "students" && <StudentsTab actor={actor}/>}
                {tab === "tax" && <TaxTab actor={actor}/>}
                {tab === "calculator" && <CalculatorTab/>}
            </div>
        </section>
    </>;
}
