import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import DataTable, { Column } from "../components/DataTable";
import DatePicker from "../components/DatePicker";
import Icon from "../components/Icon";
import Modal from "../components/Modal";
import ModuleTabs from "../components/ModuleTabs";
import PageHead from "../components/PageHead";
import SearchSelect from "../components/SearchSelect";
import { KpiRow } from "../components/Charts";
import { usePermission } from "../hooks/usePermission";
import { reloadCollection, useDb } from "../lib/schoolData";
import axiosInstance from "../utils/axios";

type Mode = "charges" | "payments" | "plans";
type ChargeRow = { id: string; charge_id: number; reference: string; responsible_id: number; responsible: string; phone?: string; student_id: number; student: string; admission_no?: string; fee: string; issue_date?: string; due_date?: string; amount: number; paid_amount: number; balance: number; status: string; };
type PaymentRow = { id: string; receipt_no: string; responsible: string; student: string; charge_no: string; fee: string; amount: number; payment_date: string; account: string; method: string; reference?: string; plan: string; status: string; };
type PlanRow = { id: string; responsible_id: number; responsible: string; student: string; charge_id: number; charge_no: string; fee: string; planned_amount: number; paid_amount: number; remaining: number; installment_amount: number; installments: number; frequency: string; start_date: string; status: string; notes?: string; };

const today = () => new Date().toISOString().slice(0, 10);
const money = (amount: number) => "$" + Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const title = (value: string) => value.replace(/(^|\s)\S/g, letter => letter.toUpperCase());
const messageOf = (error: any) => error?.message || error?.errors?.amount?.[0] || error?.errors?.charge_id?.[0] || "Could not save this record.";
const fetchList = async <T,>(url: string): Promise<T[]> => (await axiosInstance.get(url)).data?.data || [];

/**
 * A responsible payment is allocated to its child's existing charge. This
 * preserves one source of truth for the school balance and receipt ledger.
 */
export default function ResponsibleFinance({ mode }: { mode: Mode }) {
    const { db } = useDb();
    const { hasPermission } = usePermission();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [charges, setCharges] = useState<ChargeRow[]>([]);
    const [payments, setPayments] = useState<PaymentRow[]>([]);
    const [plans, setPlans] = useState<PlanRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [paymentOpen, setPaymentOpen] = useState(false);
    const [planOpen, setPlanOpen] = useState(false);
    const [selectedChargeId, setSelectedChargeId] = useState("");
    const [payment, setPayment] = useState({ amount: "", account_id: "", payment_date: today(), transaction_id: "", remarks: "", payment_plan_id: "" });
    const [plan, setPlan] = useState({ installment_amount: "", frequency: "monthly", start_date: today(), notes: "" });
    const [saving, setSaving] = useState(false);
    const openedFromLink = useRef(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            if (mode === "charges") {
                setCharges(await fetchList<ChargeRow>("/school/responsible-finance/charges"));
            } else if (mode === "payments") {
                const [open, history, planRows] = await Promise.all([
                    fetchList<ChargeRow>("/school/responsible-finance/open-charges"),
                    fetchList<PaymentRow>("/school/responsible-finance/payments"),
                    fetchList<PlanRow>("/school/responsible-finance/plans"),
                ]);
                setCharges(open); setPayments(history); setPlans(planRows);
            } else {
                const [open, planRows] = await Promise.all([
                    fetchList<ChargeRow>("/school/responsible-finance/open-charges"),
                    fetchList<PlanRow>("/school/responsible-finance/plans"),
                ]);
                setCharges(open); setPlans(planRows);
            }
        } catch (error) {
            toast.error(messageOf(error));
        } finally {
            setLoading(false);
        }
    }, [mode]);

    useEffect(() => { void load(); }, [load]);

    const activeAccounts = useMemo(() => db.accounts.filter(account => account.status !== false), [db.accounts]);
    const selectedCharge = charges.find(row => String(row.charge_id) === selectedChargeId);
    const activePlansForCharge = plans.filter(row => row.status === "active" && String(row.charge_id) === selectedChargeId);
    const canCreatePayment = hasPermission("create receipts");
    const canCreatePlan = hasPermission("create charges");

    const openPayment = (charge?: ChargeRow) => {
        const chosen = charge || charges.find(row => String(row.charge_id) === selectedChargeId);
        setSelectedChargeId(chosen ? String(chosen.charge_id) : "");
        setPayment({ amount: chosen ? String(chosen.balance) : "", account_id: activeAccounts[0]?.id || "", payment_date: today(), transaction_id: "", remarks: "", payment_plan_id: "" });
        setPaymentOpen(true);
    };

    useEffect(() => {
        const chargeId = searchParams.get("charge");
        if (mode !== "payments" || !chargeId || openedFromLink.current || !charges.length) return;
        const charge = charges.find(row => String(row.charge_id) === chargeId);
        if (!charge) return;
        openedFromLink.current = true;
        openPayment(charge);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, charges, searchParams]);

    const openPlan = (charge?: ChargeRow) => {
        const chosen = charge || charges.find(row => String(row.charge_id) === selectedChargeId);
        setSelectedChargeId(chosen ? String(chosen.charge_id) : "");
        setPlan({ installment_amount: chosen ? String(chosen.balance) : "", frequency: "monthly", start_date: today(), notes: "" });
        setPlanOpen(true);
    };

    const chooseCharge = (value: string, target: "payment" | "plan") => {
        const chosen = charges.find(row => String(row.charge_id) === value);
        setSelectedChargeId(value);
        if (target === "payment") setPayment(current => ({ ...current, amount: chosen ? String(chosen.balance) : "", payment_plan_id: "" }));
        else setPlan(current => ({ ...current, installment_amount: chosen ? String(chosen.balance) : "" }));
    };

    const savePayment = async (event: FormEvent) => {
        event.preventDefault();
        if (!selectedCharge) return toast.error("Choose a responsible charge.");
        if (!payment.account_id) return toast.error("Choose the Finance Account receiving this payment.");
        setSaving(true);
        try {
            await axiosInstance.post("/school/responsible-finance/payments", {
                responsible_id: selectedCharge.responsible_id, charge_id: selectedCharge.charge_id, account_id: Number(payment.account_id), amount: Number(payment.amount),
                payment_date: payment.payment_date, transaction_id: payment.transaction_id || null, remarks: payment.remarks || null,
                payment_plan_id: payment.payment_plan_id ? Number(payment.payment_plan_id) : null,
            });
            toast.success("Responsible payment recorded.");
            setPaymentOpen(false);
            await Promise.all([load(), reloadCollection("accounts")]);
        } catch (error) {
            toast.error(messageOf(error));
        } finally {
            setSaving(false);
        }
    };

    const savePlan = async (event: FormEvent) => {
        event.preventDefault();
        if (!selectedCharge) return toast.error("Choose a responsible charge.");
        setSaving(true);
        try {
            await axiosInstance.post("/school/responsible-finance/plans", {
                responsible_id: selectedCharge.responsible_id, charge_id: selectedCharge.charge_id, installment_amount: Number(plan.installment_amount),
                frequency: plan.frequency, start_date: plan.start_date, notes: plan.notes || null,
            });
            toast.success("Payment plan created.");
            setPlanOpen(false);
            await load();
        } catch (error) {
            toast.error(messageOf(error));
        } finally {
            setSaving(false);
        }
    };

    const cancelPlan = async (row: PlanRow) => {
        if (!window.confirm("Cancel the payment plan for " + row.responsible + "? Existing payments stay recorded.")) return;
        try {
            await axiosInstance.patch("/school/responsible-finance/plans/" + row.id + "/cancel", { notes: "Cancelled from Payment Plans." });
            toast.success("Payment plan cancelled.");
            await load();
        } catch (error) {
            toast.error(messageOf(error));
        }
    };

    const chargeColumns: Column<ChargeRow>[] = [
        { key: "responsible", header: "Responsible", render: row => <div><b className="text-title">{row.responsible}</b><small>{row.phone || "No phone"}</small></div> },
        { key: "student", header: "Student", render: row => <div><b>{row.student}</b><small>{row.admission_no || ""}</small></div> },
        { key: "reference", header: "Charge" }, { key: "fee", header: "Fee" },
        { key: "issue_date", header: "Issued" }, { key: "due_date", header: "Due", render: row => row.due_date || "—" },
        { key: "amount", header: "Total", align: "right", value: row => row.amount, render: row => money(row.amount) },
        { key: "paid_amount", header: "Paid", align: "right", value: row => row.paid_amount, render: row => money(row.paid_amount) },
        { key: "balance", header: "Balance", align: "right", value: row => row.balance, render: row => <b className={row.balance > 0 ? "student-balance" : "student-clear"}>{money(row.balance)}</b> },
        { key: "status", header: "Status", render: row => <span className={"status-badge " + row.status}>{title(row.status)}</span> },
    ];
    const paymentColumns: Column<PaymentRow>[] = [
        { key: "receipt_no", header: "Receipt" }, { key: "responsible", header: "Responsible" }, { key: "student", header: "Student" }, { key: "fee", header: "Fee" },
        { key: "amount", header: "Amount", align: "right", value: row => row.amount, render: row => <b>{money(row.amount)}</b> },
        { key: "payment_date", header: "Date" }, { key: "account", header: "Finance Account" }, { key: "plan", header: "Payment Plan" },
        { key: "status", header: "Status", render: row => <span className={"status-badge " + row.status}>{title(row.status)}</span> },
    ];
    const planColumns: Column<PlanRow>[] = [
        { key: "responsible", header: "Responsible" }, { key: "student", header: "Student" }, { key: "charge_no", header: "Charge" }, { key: "fee", header: "Fee" },
        { key: "planned_amount", header: "Agreed", align: "right", value: row => row.planned_amount, render: row => money(row.planned_amount) },
        { key: "paid_amount", header: "Paid", align: "right", value: row => row.paid_amount, render: row => money(row.paid_amount) },
        { key: "remaining", header: "Remaining", align: "right", value: row => row.remaining, render: row => <b>{money(row.remaining)}</b> },
        { key: "installment_amount", header: "Installment", align: "right", value: row => row.installment_amount, render: row => money(row.installment_amount) + " × " + row.installments },
        { key: "frequency", header: "Frequency", render: row => title(row.frequency) }, { key: "start_date", header: "First Due" },
        { key: "status", header: "Status", render: row => <span className={"status-badge " + row.status}>{title(row.status)}</span> },
    ];

    const page = {
        charges: { title: "Responsible Charges", description: "Student charges grouped with the responsible person who can settle them.", table: "Responsible Charges" },
        payments: { title: "Responsible Payments", description: "Record a parent or guardian payment against one exact student charge.", table: "Responsible Payments" },
        plans: { title: "Payment Plans", description: "Track a responsible person's agreement to pay a remaining charge in instalments.", table: "Payment Plans" },
    }[mode];
    const openBalance = charges.filter(row => row.balance > 0).reduce((sum, row) => sum + row.balance, 0);

    return <>
        <PageHead title={page.title} description={page.description} onRefresh={() => void load()}>
            {mode === "payments" && canCreatePayment && <button className="btn btn-primary" onClick={() => openPayment()}><Icon name="plus" size={16}/> Record Responsible Payment</button>}
            {mode === "plans" && canCreatePlan && <button className="btn btn-primary" onClick={() => openPlan()}><Icon name="plus" size={16}/> Create Payment Plan</button>}
        </PageHead>
        <ModuleTabs group="finance"/>
        {mode === "charges" && <KpiRow items={[
            { label: "Responsible Charges", value: charges.length }, { label: "Outstanding", value: money(openBalance), tone: "blue" },
            { label: "Responsible People", value: new Set(charges.filter(row => row.balance > 0).map(row => row.responsible_id)).size, tone: "violet" },
            { label: "Paid Charges", value: charges.filter(row => row.balance <= 0).length, tone: "green" },
        ]}/>}
        {mode === "payments" && <KpiRow items={[
            { label: "Payments Received", value: payments.filter(row => row.status === "active").length },
            { label: "Collected", value: money(payments.filter(row => row.status === "active").reduce((sum, row) => sum + row.amount, 0)), tone: "green" },
            { label: "Open Responsible Charges", value: charges.length, tone: "violet" },
        ]}/>}
        {mode === "plans" && <KpiRow items={[
            { label: "Active Plans", value: plans.filter(row => row.status === "active").length },
            { label: "Planned Balance", value: money(plans.filter(row => row.status === "active").reduce((sum, row) => sum + row.remaining, 0)), tone: "blue" },
            { label: "Completed Plans", value: plans.filter(row => row.status === "completed").length, tone: "green" },
        ]}/>}

        {mode === "charges" && <DataTable rows={charges} columns={chargeColumns} title={page.table} selectable={false} searchPlaceholder="Search responsible, student, charge or fee" emptyText={loading ? "Loading responsible charges…" : "No responsible charges found."} initialSort={{ key: "issue_date", dir: "desc" }} actions={row => row.balance > 0 && canCreatePayment ? <button title="Record responsible payment" onClick={() => navigate("/finance/responsible-payments?charge=" + row.charge_id)}><Icon name="money" size={15}/></button> : null}/>}
        {mode === "payments" && <DataTable rows={payments} columns={paymentColumns} title={page.table} selectable={false} searchPlaceholder="Search receipt, responsible, student or charge" emptyText={loading ? "Loading responsible payments…" : "No responsible payments recorded yet."} initialSort={{ key: "payment_date", dir: "desc" }}/>}
        {mode === "plans" && <DataTable rows={plans} columns={planColumns} title={page.table} selectable={false} searchPlaceholder="Search responsible, student, charge or fee" emptyText={loading ? "Loading payment plans…" : "No payment plans created yet."} initialSort={{ key: "start_date", dir: "desc" }} actions={row => row.status === "active" && hasPermission("edit charges") ? <button title="Cancel payment plan" className="danger" onClick={() => void cancelPlan(row)}><Icon name="close" size={15}/></button> : null}/>}

        <Modal open={paymentOpen} onClose={() => setPaymentOpen(false)} title="Record Responsible Payment" subtitle={selectedCharge ? selectedCharge.responsible + " • " + selectedCharge.student + " • Remaining " + money(selectedCharge.balance) : "Select the charge the responsible person is paying."} size="wide" footer={<><button className="btn btn-cancel" onClick={() => setPaymentOpen(false)} disabled={saving}>Cancel</button><button className="btn btn-primary" type="submit" form="responsible-payment-form" disabled={saving || !selectedCharge}>{saving ? "Saving…" : "Record Payment"}</button></>}>
            <form id="responsible-payment-form" className="form-grid clean-form" onSubmit={savePayment}>
                <div className="field full"><span>Responsible Charge <i>*</i></span><SearchSelect value={selectedChargeId} onChange={v => chooseCharge(v, "payment")} choices={charges.map(row => ({ value: String(row.charge_id), label: `${row.responsible} — ${row.student} — ${row.fee} — Due ${money(row.balance)}` }))} placeholder="Select charge to pay"/></div>
                <label className="field"><span>Amount <i>*</i></span><input required type="number" min="0.01" max={selectedCharge?.balance || undefined} step="0.01" value={payment.amount} onChange={event => setPayment(current => ({ ...current, amount: event.target.value }))} placeholder="Amount received"/></label>
                <div className="field"><span>Payment Date <i>*</i></span><DatePicker value={payment.payment_date} onChange={payment_date => setPayment(current => ({ ...current, payment_date }))} ariaLabel="Payment Date"/></div>
                <div className="field"><span>Finance Account <i>*</i></span><SearchSelect value={payment.account_id} onChange={account_id => setPayment(current => ({ ...current, account_id }))} choices={activeAccounts.map((account: { id: string | number; institution?: unknown; type?: unknown; kind?: unknown }) => ({ value: String(account.id), label: `${String(account.institution || account.type || account.id)} — ${title(String(account.kind || "cash"))}` }))} placeholder="Select Finance Account"/><small className="field-hint">Cash, Bank, or Wallet account receiving this payment.</small></div>
                <div className="field"><span>Payment Plan</span><SearchSelect value={payment.payment_plan_id} onChange={payment_plan_id => setPayment(current => ({ ...current, payment_plan_id }))} choices={activePlansForCharge.map(row => ({ value: String(row.id), label: `Plan #${row.id} — Remaining ${money(row.remaining)}` }))} placeholder="No payment plan"/></div>
                <label className="field"><span>Reference Number</span><input value={payment.transaction_id} onChange={event => setPayment(current => ({ ...current, transaction_id: event.target.value }))} placeholder="Bank, wallet, or receipt reference"/></label>
                <label className="field"><span>Remarks</span><input value={payment.remarks} onChange={event => setPayment(current => ({ ...current, remarks: event.target.value }))} placeholder="Optional payment note"/></label>
            </form>
        </Modal>
        <Modal open={planOpen} onClose={() => setPlanOpen(false)} title="Create Payment Plan" subtitle={selectedCharge ? selectedCharge.responsible + " agrees to settle " + money(selectedCharge.balance) + " for " + selectedCharge.student + "." : "Choose the remaining charge the responsible person will pay later."} size="wide" footer={<><button className="btn btn-cancel" onClick={() => setPlanOpen(false)} disabled={saving}>Cancel</button><button className="btn btn-primary" type="submit" form="payment-plan-form" disabled={saving || !selectedCharge}>{saving ? "Saving…" : "Create Payment Plan"}</button></>}>
            <form id="payment-plan-form" className="form-grid clean-form" onSubmit={savePlan}>
                <div className="field full"><span>Responsible Charge <i>*</i></span><SearchSelect value={selectedChargeId} onChange={v => chooseCharge(v, "plan")} choices={charges.map(row => ({ value: String(row.charge_id), label: `${row.responsible} — ${row.student} — ${row.fee} — Remaining ${money(row.balance)}` }))} placeholder="Select charge for payment plan"/></div>
                <label className="field"><span>Agreement Amount</span><input readOnly value={selectedCharge ? money(selectedCharge.balance) : ""} placeholder="Select a charge first"/><small className="field-hint">A plan covers the exact remaining balance.</small></label>
                <label className="field"><span>Each Installment <i>*</i></span><input required type="number" min="0.01" max={selectedCharge?.balance || undefined} step="0.01" value={plan.installment_amount} onChange={event => setPlan(current => ({ ...current, installment_amount: event.target.value }))} placeholder="Amount per installment"/></label>
                <label className="field"><span>Frequency <i>*</i></span><select value={plan.frequency} onChange={event => setPlan(current => ({ ...current, frequency: event.target.value }))}><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
                <div className="field"><span>First Payment Due <i>*</i></span><DatePicker value={plan.start_date} onChange={start_date => setPlan(current => ({ ...current, start_date }))} ariaLabel="First Payment Due"/></div>
                <label className="field full"><span>Agreement Note</span><textarea value={plan.notes} onChange={event => setPlan(current => ({ ...current, notes: event.target.value }))} placeholder="Reason, agreed date, or payment arrangement details"/></label>
            </form>
        </Modal>
    </>;
}
