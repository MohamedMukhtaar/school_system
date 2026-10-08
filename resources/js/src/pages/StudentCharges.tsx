import { FormEvent, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { settle } from "../lib/remote";
import Icon from "../components/Icon";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import ModuleTabs from "../components/ModuleTabs";
import SearchSelect from "../components/SearchSelect";
import DataTable, { Column, sheetFromColumns } from "../components/DataTable";
import { KpiRow } from "../components/Charts";
import { IRootState } from "../store";
import { ACADEMIC_YEAR, TERMS, collectionApi, Rec, useDb } from "../lib/schoolData";
import { generateRef } from "../lib/numbering";
import { priceFor } from "../lib/pricing";
import { periodLabel } from "../lib/studentAccount";
import { exportSheet, ExportFormat } from "../lib/spreadsheet";

type Target = "all" | "level" | "class" | "student";
const TARGETS: { id: Target; label: string }[] = [
    { id: "all", label: "All Students" }, { id: "level", label: "A Level" }, { id: "class", label: "A Class" }, { id: "student", label: "One Student" },
];
const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const round = (n: number) => Math.round(n * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);
const net = (c: Rec) => Number(c.amount) - Number(c.discount || 0) + Number(c.tax || 0);

/** Student Charges: post fees to all students, a level, a class or one student — once per period. */
export default function StudentCharges() {
    const { db } = useDb();
    const user = useSelector((state: IRootState) => state.auth.user);
    const actor = user?.name || "Admin";
    const shown = useRef<Rec[]>([]);
    const [open, setOpen] = useState(false);
    const [cancelling, setCancelling] = useState<Rec | null>(null);
    const [reason, setReason] = useState("");
    const [filters, setFilters] = useState({ fee: "", classId: "", status: "Active", year: String(new Date().getFullYear()), from: "", to: "" });
    const [form, setForm] = useState({ target: "all" as Target, level: "", classId: "", studentId: "", fee: "", month: today().slice(0, 7), term: TERMS[0], date: today(), note: "" });

    const levelOf = (studentId: string) => db.classes.find(c => c.id === db.students.find(s => s.id === studentId)?.classId)?.level || "";
    const className = (studentId: string) => db.classes.find(c => c.id === db.students.find(s => s.id === studentId)?.classId)?.name || "—";
    const studentName = (id: string) => db.students.find(s => s.id === id)?.name || id;
    const feeNames = [...new Set(db.feeStructure.filter(f => f.status !== "Inactive").map(f => String(f.name)))];
    const priceItem = (level: string, fee: string) => db.feeStructure.find(f => f.level === level && f.name === fee && f.status !== "Inactive" && (!f.academicYear || f.academicYear === ACADEMIC_YEAR));
    const frequency = String(db.feeStructure.find(f => f.name === form.fee)?.frequency || "Monthly");
    const period = frequency === "Monthly" ? form.month : frequency === "Termly" ? `${ACADEMIC_YEAR} ${form.term}` : ACADEMIC_YEAR;

    // who would be charged, who is skipped and why
    const plan = useMemo(() => {
        if (!form.fee || !period) return { charge: [] as { studentId: string; amount: number; discount: number; tax: number; note: string }[], duplicate: 0, noPrice: 0 };
        const active = db.students.filter(s => s.status === "Active");
        const targets = form.target === "all" ? active : form.target === "level" ? active.filter(s => levelOf(s.id) === form.level) : form.target === "class" ? active.filter(s => s.classId === form.classId) : active.filter(s => s.id === form.studentId);
        let duplicate = 0, noPrice = 0;
        const charge = targets.flatMap(s => {
            const item = priceItem(levelOf(s.id), form.fee);
            if (!item) { noPrice++; return []; }
            if (db.studentCharges.some(c => c.studentId === s.id && c.feeName === form.fee && c.period === period && c.status !== "Cancelled")) { duplicate++; return []; }
            const amount = Number(item.amount) || 0;
            // the discount and tax that apply on the charge date are fixed on the charge
            const quote = priceFor(s.id, form.fee, form.date);
            const discount = round(Math.min(amount, quote?.discount || 0));
            const tax = quote ? round(quote.total - quote.net) : 0;
            return [{ studentId: s.id, amount, discount, tax, note: quote?.discounts.map(d => `${d.award.type} (${d.award.id})`).join(", ") || "" }];
        });
        return { charge, duplicate, noPrice };
    }, [form, period, db.students, db.classes, db.feeStructure, db.studentCharges]); // eslint-disable-line react-hooks/exhaustive-deps

    const openForm = () => { setForm(f => ({ ...f, fee: f.fee || feeNames[0] || "", level: f.level || String(db.levels[0]?.name || ""), classId: f.classId || db.classes[0]?.id || "", date: today(), month: today().slice(0, 7) })); setOpen(true); };
    const [saving, setSaving] = useState(false);
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (saving) return;
        if (!form.date) return void toast.error("Choose the charge date");
        if (form.target === "student" && !form.studentId) return void toast.error("Choose the student");
        if (!plan.charge.length) return void toast.error(plan.duplicate ? "Everyone selected is already charged for this period" : "No students to charge");
        const taken = db.studentCharges.map(c => String(c.id));
        const rows = plan.charge.map(p => {
            const id = generateRef("Charge", taken, form.date);
            taken.push(id);
            return { id, studentId: p.studentId, feeName: form.fee, level: levelOf(p.studentId), academicYear: ACADEMIC_YEAR, period, date: form.date, amount: p.amount, discount: p.discount, tax: p.tax, discountNote: p.note, note: form.note.trim(), status: "Active", createdBy: actor };
        });
        setSaving(true);
        const ok = await settle(collectionApi("studentCharges").upsertMany(rows), `${rows.length} charge${rows.length === 1 ? "" : "s"} posted${plan.duplicate ? ` · ${plan.duplicate} already charged, skipped` : ""}`);
        setSaving(false);
        if (ok) setOpen(false);
    };

    // a charge can only be cancelled if the payments already received are still covered by the other charges
    const cancelProblem = (c: Rec) => {
        const remaining = db.studentCharges.filter(x => x.id !== c.id && x.studentId === c.studentId && x.feeName === c.feeName && x.status !== "Cancelled").reduce((a, x) => a + net(x), 0);
        const paid = db.feePayments.filter(p => p.studentId === c.studentId && p.feeType === c.feeName && p.status !== "Cancelled").reduce((a, p) => a + Number(p.amount), 0);
        return paid > remaining + 0.001 ? `${studentName(String(c.studentId))} has already paid ${money(paid)} for ${c.feeName}. Cancel or move the payment first.` : "";
    };
    const cancel = async () => {
        if (!cancelling) return;
        if (reason.trim().length < 10) return void toast.error("Give a reason of at least 10 characters");
        const problem = cancelProblem(cancelling);
        if (problem) return void toast.error(problem);
        if (!await settle(collectionApi("studentCharges").update({ ...cancelling, status: "Cancelled", cancelReason: reason.trim(), cancelledBy: actor }), `Charge ${cancelling.id} cancelled`)) return;
        setCancelling(null); setReason("");
    };

    // year (current year by default) and an optional date range, both on the charge date
    const years = [...new Set([String(new Date().getFullYear()), ...db.studentCharges.map(c => String(c.date || "").slice(0, 4)).filter(Boolean)])].sort().reverse();
    const badRange = !!(filters.from && filters.to && filters.from > filters.to);
    const inDates = (c: Rec) => { const d = String(c.date || ""); return (!filters.year || d.startsWith(filters.year)) && (badRange || ((!filters.from || d >= filters.from) && (!filters.to || d <= filters.to))); };
    const rows = db.studentCharges.filter(c => inDates(c) && (!filters.fee || c.feeName === filters.fee) && (!filters.classId || db.students.find(s => s.id === c.studentId)?.classId === filters.classId) && (!filters.status || c.status === filters.status));
    const active = rows.filter(c => c.status !== "Cancelled");
    const columns: Column<Rec>[] = [
        { key: "id", header: "Reference" },
        { key: "date", header: "Date" },
        { key: "student", header: "Student", value: r => studentName(String(r.studentId)), render: r => <b className="text-title">{studentName(String(r.studentId))}</b> },
        { key: "class", header: "Class", value: r => className(String(r.studentId)) },
        { key: "feeName", header: "Fee" },
        { key: "period", header: "Period", value: r => periodLabel(String(r.period || "")) },
        { key: "amount", header: "Amount", align: "right", value: r => Number(r.amount), render: r => money(Number(r.amount)) },
        { key: "discount", header: "Discount", align: "right", value: r => Number(r.discount || 0), render: r => Number(r.discount) ? `− ${money(Number(r.discount))}` : "—" },
        { key: "net", header: "Net", align: "right", value: r => net(r), render: r => <b>{money(net(r))}</b> },
        { key: "status", header: "Status" },
        { key: "createdBy", header: "By", value: r => String(r.createdBy || "System") },
    ];
    const exportAll = (format: ExportFormat) => exportSheet(format, "Student Charges", sheetFromColumns(columns, shown.current));
    const fee = db.feeStructure.find(f => f.name === form.fee);

    return <>
        <PageHead title="Student Charges" description="Fees posted to students. Payments are recorded against these charges." onExport={exportAll}>
            <button className="btn btn-primary" onClick={openForm}><Icon name="plus" size={16}/> Charge Students</button>
        </PageHead>
        <ModuleTabs group="finance"/>
        <KpiRow items={[
            { label: "Charges", value: active.length },
            { label: "Total Charged", value: money(active.reduce((a, c) => a + Number(c.amount), 0)), tone: "blue" },
            { label: "Discounts", value: money(active.reduce((a, c) => a + Number(c.discount || 0), 0)), tone: "green" },
            { label: "Students Charged", value: new Set(active.map(c => c.studentId)).size, tone: "violet" },
        ]}/>
        <DataTable rows={rows} columns={columns} title="Student Charges" viewRef={shown} selectable={false} searchPlaceholder="Search student, reference or fee" initialSort={{ key: "date", dir: "desc" }}
            filters={<>
                <select value={filters.fee} onChange={e => setFilters({ ...filters, fee: e.target.value })} aria-label="Fee"><option value="">All fees</option>{feeNames.map(n => <option key={n}>{n}</option>)}</select>
                <select value={filters.classId} onChange={e => setFilters({ ...filters, classId: e.target.value })} aria-label="Class"><option value="">All classes</option>{db.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })} aria-label="Status"><option value="">All statuses</option><option>Active</option><option>Cancelled</option></select>
                <select value={filters.year} onChange={e => setFilters({ ...filters, year: e.target.value })} aria-label="Year"><option value="">All years</option>{years.map(y => <option key={y}>{y}</option>)}</select>
                <label className="charge-date"><span>From</span><input type="date" value={filters.from} max={filters.to || undefined} onChange={e => setFilters({ ...filters, from: e.target.value })} aria-label="From date"/></label>
                <label className="charge-date"><span>To</span><input type="date" value={filters.to} min={filters.from || undefined} onChange={e => setFilters({ ...filters, to: e.target.value })} aria-label="To date"/></label>
                {(filters.from || filters.to) && <button type="button" className="btn btn-light charge-clear" onClick={() => setFilters({ ...filters, from: "", to: "" })} title="Clear dates"><Icon name="close" size={14}/></button>}
            </>}
            actions={r => r.status !== "Cancelled" ? <button title="Cancel charge" className="danger" onClick={() => { setCancelling(r); setReason(""); }}><Icon name="close" size={15}/></button> : null}/>

        <Modal open={open} onClose={() => setOpen(false)} title="Charge Students" size="wide"
            footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="charge-form" disabled={saving || !plan.charge.length}>Post {plan.charge.length || ""} Charge{plan.charge.length === 1 ? "" : "s"}</button></>}>
            <form id="charge-form" className="form-grid clean-form" onSubmit={submit}>
                <div className="field full"><span>Charge to</span><div className="charge-targets" role="radiogroup">{TARGETS.map(t => <button type="button" key={t.id} role="radio" aria-checked={form.target === t.id} className={form.target === t.id ? "active" : ""} onClick={() => setForm({ ...form, target: t.id })}>{t.label}</button>)}</div></div>
                {form.target === "level" && <label className="field"><span>Level <i>*</i></span><select value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>{db.levels.map(l => <option key={l.id}>{String(l.name)}</option>)}</select></label>}
                {form.target === "class" && <label className="field"><span>Class <i>*</i></span><select value={form.classId} onChange={e => setForm({ ...form, classId: e.target.value })}>{db.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
                {form.target === "student" && <div className="field"><span>Student <i>*</i></span><SearchSelect value={form.studentId} onChange={value => setForm({ ...form, studentId: value })} choices={db.students.filter(s => s.status === "Active").map(s => ({ value: s.id, label: s.name, hint: `${s.id} · ${className(s.id)}` }))} placeholder="Select student"/></div>}
                <label className="field"><span>Fee <i>*</i></span><select value={form.fee} onChange={e => setForm({ ...form, fee: e.target.value })}>{feeNames.map(n => <option key={n}>{n}</option>)}</select>{fee && <small className="field-hint">{String(fee.frequency)} · price comes from each student's level</small>}</label>
                {frequency === "Monthly" && <label className="field"><span>Month <i>*</i></span><input type="month" required value={form.month} onChange={e => setForm({ ...form, month: e.target.value })}/></label>}
                {frequency === "Termly" && <label className="field"><span>Term <i>*</i></span><select value={form.term} onChange={e => setForm({ ...form, term: e.target.value })}>{TERMS.map(t => <option key={t}>{t}</option>)}</select></label>}
                {frequency !== "Monthly" && frequency !== "Termly" && <label className="field"><span>Period</span><input value={ACADEMIC_YEAR} readOnly/></label>}
                <label className="field"><span>Charge Date <i>*</i></span><input type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/></label>
                <label className="field full"><span>Note</span><input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })}/></label>
                <div className="field full charge-preview">
                    <div><b>{plan.charge.length}</b><span>to charge</span></div>
                    <div><b>{money(plan.charge.reduce((a, p) => a + p.amount - p.discount + p.tax, 0))}</b><span>total</span></div>
                    <div className={plan.duplicate ? "warn" : ""}><b>{plan.duplicate}</b><span>already charged ({periodLabel(period)})</span></div>
                    {plan.noPrice > 0 && <div className="warn"><b>{plan.noPrice}</b><span>no price for their level</span></div>}
                </div>
            </form>
        </Modal>

        <Modal open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel Charge" subtitle={cancelling ? `${cancelling.id} · ${studentName(String(cancelling.studentId))} · ${cancelling.feeName} ${periodLabel(String(cancelling.period || ""))}` : ""}
            footer={<><button className="btn btn-cancel" onClick={() => setCancelling(null)}>Keep Charge</button><button className="btn btn-primary" onClick={cancel}>Cancel Charge</button></>}>
            {cancelling && cancelProblem(cancelling) ? <p className="auth-error">{cancelProblem(cancelling)}</p> : <label className="field"><span>Reason <i>*</i></span><textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Why is this charge being cancelled?"/></label>}
        </Modal>
    </>;
}
