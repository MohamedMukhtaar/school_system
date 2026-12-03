import { FormEvent, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { settle } from "../../lib/remote";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import DataTable, { sheetFromColumns } from "../../components/DataTable";
import { KpiRow } from "../../components/Charts";
import { IRootState } from "../../store";
import { ACADEMIC_YEAR, collectionApi, Rec, useDb } from "../../lib/schoolData";
import { generateRef } from "../../lib/numbering";
import { exportSheet, ExportFormat } from "../../lib/spreadsheet";
import { chargeLookups, initialChargeFilters, initialChargeForm, money, net, today } from "./helpers";
import { useChargePlan } from "./useChargePlan";
import { chargeColumns } from "./columns";
import ChargeFiltersBar from "./ChargeFiltersBar";
import ChargeFormModal from "./ChargeFormModal";
import CancelChargeModal from "./CancelChargeModal";

/** Student Charges: post fees to all students, a level, a class or one student — once per period. */
export default function StudentCharges() {
    const { db } = useDb();
    const user = useSelector((state: IRootState) => state.auth.user);
    const actor = user?.name || "Admin";
    const shown = useRef<Rec[]>([]);
    const [open, setOpen] = useState(false);
    const [cancelling, setCancelling] = useState<Rec | null>(null);
    const [reason, setReason] = useState("");
    const [filters, setFilters] = useState(initialChargeFilters);
    const [tab, setTab] = useState<"Paid" | "Unpaid">("Unpaid");
    const [form, setForm] = useState(initialChargeForm);

    const { levelOf, className, studentName } = chargeLookups(db);
    const feeNames = [...new Set(db.feeStructure.filter(f => f.status !== "Inactive").map(f => String(f.name)))];
    const frequency = String(db.feeStructure.find(f => f.name === form.fee)?.frequency || "Monthly");
    const period = frequency === "Monthly" ? form.month : frequency === "Termly" ? `${ACADEMIC_YEAR} ${form.term}` : ACADEMIC_YEAR;

    // who would be charged, who is skipped and why
    const plan = useChargePlan(db, form, period);

    const openForm = () => {
        setForm(f => ({
            ...f,
            fee: f.fee || feeNames[0] || "",
            level: f.level || String(db.levels[0]?.name || ""),
            classId: f.classId || db.classes[0]?.id || "",
            date: today(),
            month: today().slice(0, 7),
        }));
        setOpen(true);
    };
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
            return {
                id,
                studentId: p.studentId,
                feeName: form.fee,
                level: levelOf(p.studentId),
                academicYear: ACADEMIC_YEAR,
                period,
                date: form.date,
                amount: p.amount,
                discount: p.discount,
                tax: p.tax,
                discountNote: p.note,
                note: form.note.trim(),
                status: "Active",
                createdBy: actor,
            };
        });
        setSaving(true);
        const ok = await settle(
            collectionApi("studentCharges").upsertMany(rows),
            `${rows.length} charge${rows.length === 1 ? "" : "s"} posted${plan.duplicate ? ` · ${plan.duplicate} already charged, skipped` : ""}`,
        );
        setSaving(false);
        if (ok) setOpen(false);
    };

    // a charge can only be cancelled if the payments already received are still covered by the other charges
    const cancelProblem = (c: Rec) => {
        const remaining = db.studentCharges
            .filter(x => x.id !== c.id && x.studentId === c.studentId && x.feeName === c.feeName && x.status !== "Cancelled")
            .reduce((a, x) => a + net(x), 0);
        const paid = db.feePayments
            .filter(p => p.studentId === c.studentId && p.feeType === c.feeName && p.status !== "Cancelled")
            .reduce((a, p) => a + Number(p.amount), 0);
        return paid > remaining + 0.001 ? `${studentName(String(c.studentId))} has already paid ${money(paid)} for ${c.feeName}. Cancel or move the payment first.` : "";
    };
    const cancel = async () => {
        if (!cancelling) return;
        if (reason.trim().length < 10) return void toast.error("Give a reason of at least 10 characters");
        const problem = cancelProblem(cancelling);
        if (problem) return void toast.error(problem);
        const update = collectionApi("studentCharges").update({ ...cancelling, status: "Cancelled", cancelReason: reason.trim(), cancelledBy: actor });
        if (!await settle(update, `Charge ${cancelling.id} cancelled`)) return;
        setCancelling(null); setReason("");
    };

    // year (current year by default) and an optional date range, both on the charge date
    const years = [...new Set([String(new Date().getFullYear()), ...db.studentCharges.map(c => String(c.date || "").slice(0, 4)).filter(Boolean)])].sort().reverse();
    const badRange = !!(filters.from && filters.to && filters.from > filters.to);
    const inDates = (c: Rec) => {
        const d = String(c.date || "");
        return (!filters.year || d.startsWith(filters.year)) && (badRange || ((!filters.from || d >= filters.from) && (!filters.to || d <= filters.to)));
    };
    const rows = db.studentCharges.filter(c => inDates(c)
        && (!filters.fee || c.feeName === filters.fee)
        && (!filters.level || db.classes.find(cls => cls.id === db.students.find(s => s.id === c.studentId)?.classId)?.level === filters.level)
        && (!filters.classId || db.students.find(s => s.id === c.studentId)?.classId === filters.classId)
        && (!filters.status || c.status === filters.status)
        && (tab === "Paid" ? c.status === "Paid" : (c.status !== "Paid" && c.status !== "Cancelled")));
    const active = rows.filter(c => c.status !== "Cancelled");
    const columns = chargeColumns(studentName, className);
    const exportAll = (format: ExportFormat) => exportSheet(format, "Student Charges", sheetFromColumns(columns, shown.current));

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
        <div className="payment-tabs" style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <button type="button" className={tab === "Paid" ? "btn btn-primary" : "btn btn-light"} onClick={() => setTab("Paid")}>Paid</button>
            <button type="button" className={tab === "Unpaid" ? "btn btn-primary" : "btn btn-light"} onClick={() => setTab("Unpaid")}>Unpaid</button>
        </div>
        <DataTable
            rows={rows}
            columns={columns}
            title="Student Charges"
            viewRef={shown}
            selectable={false}
            searchPlaceholder="Search student, reference or fee"
            initialSort={{ key: "date", dir: "desc" }}
            filters={<ChargeFiltersBar db={db} filters={filters} setFilters={setFilters} feeNames={feeNames} years={years}/>}
            actions={r => r.status !== "Cancelled"
                ? <button title="Cancel charge" className="danger" onClick={() => { setCancelling(r); setReason(""); }}><Icon name="close" size={15}/></button>
                : null}
        />

        <ChargeFormModal
            open={open}
            onClose={() => setOpen(false)}
            db={db}
            form={form}
            setForm={setForm}
            plan={plan}
            period={period}
            frequency={frequency}
            feeNames={feeNames}
            saving={saving}
            onSubmit={submit}
            className={className}
        />

        <CancelChargeModal
            cancelling={cancelling}
            onClose={() => setCancelling(null)}
            reason={reason}
            setReason={setReason}
            onCancel={cancel}
            cancelProblem={cancelProblem}
            studentName={studentName}
        />
    </>;
}
