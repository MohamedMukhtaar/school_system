import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import DatePicker from "../../components/DatePicker";
import DeleteDialog from "../../components/DeleteDialog";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import ModuleTabs from "../../components/ModuleTabs";
import PageHead from "../../components/PageHead";
import SearchSelect from "../../components/SearchSelect";
import StatusBadge from "../../components/StatusBadge";
import { KpiRow } from "../../components/Charts";
import { usePermission } from "../../hooks/usePermission";
import { choice, money } from "../../lib/entityConfigs/helpers";
import { useT } from "../../lib/i18n";
import { generateRef } from "../../lib/numbering";
import { apiError } from "../../lib/remote";
import { collectionApi, formatDate, Rec, reloadCollection, todayIso, useDb } from "../../lib/schoolData";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import { accountById, methodForAccount } from "../../lib/stores/money";
import { monthLabel } from "../entity/helpers";
import Unauthorized from "../Unauthorized";

type Mode = "charges" | "payments";

const netOf = (row: Rec) => Math.max(0, Number(row.basic || 0) + Number(row.allowances || 0) - Number(row.deductions || 0));

export default function PayrollPage({ mode }: { mode: Mode }) {
    const { db, version } = useDb();
    const { hasPermission } = usePermission();
    const { tr } = useT();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const canView = hasPermission("view payroll");
    const canCreate = hasPermission("create payroll");
    const canEdit = hasPermission("edit payroll");
    const canDelete = hasPermission("delete payroll");

    const api = useMemo(() => collectionApi("payroll"), []);
    const employeeChoices = useMemo(() => choice.employees(db), [db, version]); // eslint-disable-line react-hooks/exhaustive-deps
    const employeeMap = useMemo(() => {
        const map = new Map<string, { name: string; salary: number }>();
        db.teachers.forEach((t) => map.set(t.id, { name: t.name, salary: Number(t.salary || 0) }));
        db.staff.forEach((s) => map.set(s.id, { name: String(s.name), salary: Number(s.salary || 0) }));
        return map;
    }, [db.teachers, db.staff, version]); // eslint-disable-line react-hooks/exhaustive-deps

    const accountChoices = useMemo(() => choice.accounts(db), [db, version]); // eslint-disable-line react-hooks/exhaustive-deps
    const rows = useMemo(
        () =>
            [...db.payroll].sort((a, b) =>
                String(b.period || "").localeCompare(String(a.period || "")) ||
                String(b.id || "").localeCompare(String(a.id || "")),
            ),
        [db.payroll, version], // eslint-disable-line react-hooks/exhaustive-deps
    );
    const pendingRows = useMemo(() => rows.filter((r) => r.status !== "Paid"), [rows]);
    const paidRows = useMemo(() => rows.filter((r) => r.status === "Paid"), [rows]);

    // Filter state
    const [statusFilter, setStatusFilter] = useState("");
    const [periodFilter, setPeriodFilter] = useState("");
    const shown = useRef<Rec[]>(rows);

    const visibleRows = useMemo(() => {
        return rows.filter((row) => {
            if (periodFilter && String(row.period || "") !== periodFilter) return false;
            if (statusFilter && String(row.status || "") !== statusFilter) return false;
            return true;
        });
    }, [rows, periodFilter, statusFilter]);

    // Charge modal state
    const [chargeOpen, setChargeOpen] = useState(false);
    const [editingCharge, setEditingCharge] = useState<Rec | null>(null);
    const [chargeForm, setChargeForm] = useState({
        employeeId: "",
        period: todayIso().slice(0, 7),
        basic: "",
        allowances: "0",
        deductions: "0",
        remarks: "",
    });
    const [chargeError, setChargeError] = useState("");
    const [savingCharge, setSavingCharge] = useState(false);

    // Payment modal state
    const [payOpen, setPayOpen] = useState(false);
    const [selectedPayrollId, setSelectedPayrollId] = useState("");
    const [payForm, setPayForm] = useState({
        accountId: "",
        paidOn: todayIso(),
        remarks: "",
    });
    const [payError, setPayError] = useState("");
    const [savingPay, setSavingPay] = useState(false);

    // Delete state
    const [deleting, setDeleting] = useState<Rec | null>(null);
    const [deletingBusy, setDeletingBusy] = useState(false);

    const openChargeCreate = () => {
        setEditingCharge(null);
        setChargeError("");
        setChargeForm({
            employeeId: "",
            period: todayIso().slice(0, 7),
            basic: "",
            allowances: "0",
            deductions: "0",
            remarks: "",
        });
        setChargeOpen(true);
    };

    const openChargeEdit = (row: Rec) => {
        setEditingCharge(row);
        setChargeError("");
        setChargeForm({
            employeeId: String(row.employeeId || ""),
            period: String(row.period || todayIso().slice(0, 7)),
            basic: String(row.basic ?? ""),
            allowances: String(row.allowances ?? "0"),
            deductions: String(row.deductions ?? "0"),
            remarks: String(row.remarks || ""),
        });
        setChargeOpen(true);
    };

    const chooseEmployee = (employeeId: string) => {
        const emp = employeeMap.get(employeeId);
        setChargeForm((current) => ({
            ...current,
            employeeId,
            basic: emp ? String(emp.salary) : "",
        }));
    };

    const saveCharge = async (event: FormEvent) => {
        event.preventDefault();
        if (!chargeForm.employeeId) return setChargeError(tr("Select an employee."));
        if (!chargeForm.period) return setChargeError(tr("Select a pay period."));
        const basic = Number(chargeForm.basic || 0);
        const allowances = Number(chargeForm.allowances || 0);
        const deductions = Number(chargeForm.deductions || 0);
        if (basic < 0 || allowances < 0 || deductions < 0) return setChargeError(tr("Amounts cannot be negative."));
        if (deductions > basic + allowances) return setChargeError(tr("Deductions cannot exceed Basic Salary + Allowances."));

        const duplicate = rows.some(
            (r) =>
                r.id !== editingCharge?.id &&
                String(r.employeeId) === chargeForm.employeeId &&
                String(r.period) === chargeForm.period,
        );
        if (duplicate) return setChargeError(tr("This employee already has a payroll entry for that month."));

        setSavingCharge(true);
        setChargeError("");
        try {
            if (editingCharge) {
                await api.update({
                    ...editingCharge,
                    employeeId: chargeForm.employeeId,
                    period: chargeForm.period,
                    basic,
                    allowances,
                    deductions,
                    remarks: chargeForm.remarks,
                });
                toast.success(tr("Payroll charge updated"));
            } else {
                await api.add({
                    id: generateRef("Payroll", rows.map((r) => String(r.id)), `${chargeForm.period}-01`),
                    employeeId: chargeForm.employeeId,
                    period: chargeForm.period,
                    basic,
                    allowances,
                    deductions,
                    remarks: chargeForm.remarks,
                    status: "Pending",
                });
                toast.success(tr("Payroll charge created"));
            }
            setChargeOpen(false);
        } catch (error) {
            setChargeError(apiError(error));
        } finally {
            setSavingCharge(false);
        }
    };

    const openPayModal = (row?: Rec) => {
        const target = row || pendingRows[0];
        const needed = target ? netOf(target) : 0;
        const activeAccounts = (db.accounts || []).filter((a) => a.status !== false);
        const preferred = activeAccounts.find((a) => Number(a.balance ?? a.opening ?? 0) >= needed)
            || activeAccounts.find((a) => Number(a.balance ?? a.opening ?? 0) > 0)
            || activeAccounts[0];
        setSelectedPayrollId(target ? String(target.id) : "");
        setPayError("");
        setPayForm({
            accountId: preferred ? String(preferred.id) : "",
            paidOn: todayIso(),
            remarks: target ? String(target.remarks || "") : "",
        });
        setPayOpen(true);
    };

    useEffect(() => {
        const payId = searchParams.get("pay");
        if (mode !== "payments" || !payId || !pendingRows.length) return;
        const target = pendingRows.find((r) => String(r.id) === payId);
        if (!target) return;
        setSearchParams({}, { replace: true });
        openPayModal(target);
    }, [mode, pendingRows, searchParams, setSearchParams]); // eslint-disable-line react-hooks/exhaustive-deps

    const pendingChoices = useMemo(
        () =>
            pendingRows.map((row) => {
                const name = employeeMap.get(String(row.employeeId))?.name || String(row.employeeId);
                return {
                    value: String(row.id),
                    label: `${name} — ${monthLabel(String(row.period || ""))} (${money(netOf(row))})`,
                    hint: String(row.id),
                };
            }),
        [pendingRows, employeeMap],
    );

    const selectedPayroll = useMemo(
        () => pendingRows.find((r) => String(r.id) === selectedPayrollId) || null,
        [pendingRows, selectedPayrollId],
    );

    const savePayment = async (event: FormEvent) => {
        event.preventDefault();
        if (!selectedPayroll) return setPayError(tr("Select a pending payroll charge."));
        const account = accountById(payForm.accountId);
        if (!account) return setPayError(tr("Select an active Finance Account."));
        const needed = netOf(selectedPayroll);
        const available = Number(account.balance ?? account.opening ?? 0);
        if (needed > available + 0.001) {
            return setPayError(`${tr("Insufficient balance")}: ${money(available)}`);
        }
        if (!payForm.paidOn) return setPayError(tr("Select payment date."));

        setSavingPay(true);
        setPayError("");
        try {
            await api.update({
                ...selectedPayroll,
                accountId: String(account.id),
                method: methodForAccount(account.id),
                paidOn: payForm.paidOn,
                remarks: payForm.remarks,
                status: "Paid",
            });
            await reloadCollection("accounts");
            toast.success(tr("Salary payment recorded"));
            setPayOpen(false);
        } catch (error) {
            setPayError(apiError(error));
        } finally {
            setSavingPay(false);
        }
    };

    const removeCharge = async () => {
        if (!deleting) return;
        setDeletingBusy(true);
        try {
            await api.remove(deleting.id);
            toast.success(tr("Payroll entry deleted"));
            setDeleting(null);
        } catch (error) {
            toast.error(apiError(error));
        } finally {
            setDeletingBusy(false);
        }
    };

    if (!canView) return <Unauthorized />;

    const employeeName = (id: unknown) => employeeMap.get(String(id))?.name || String(id || "—");

    const columns: Column<Rec>[] = [
        { key: "id", header: "Payroll ID", render: (r) => <span className="record-id">{String(r.id)}</span> },
        { key: "employeeId", header: "Employee", value: (r) => employeeName(r.employeeId), render: (r) => <b>{employeeName(r.employeeId)}</b> },
        { key: "period", header: "Pay Period", value: (r) => monthLabel(String(r.period || "")), render: (r) => monthLabel(String(r.period || "")) },
        { key: "basic", header: "Basic Salary", value: (r) => Number(r.basic || 0), render: (r) => money(Number(r.basic || 0)) },
        { key: "allowances", header: "Allowances", value: (r) => Number(r.allowances || 0), render: (r) => money(Number(r.allowances || 0)) },
        { key: "deductions", header: "Deductions", value: (r) => Number(r.deductions || 0), render: (r) => money(Number(r.deductions || 0)) },
        { key: "net", header: "Net Salary", value: (r) => netOf(r), render: (r) => <b>{money(netOf(r))}</b> },
        ...(mode === "payments"
            ? [
                  { key: "method", header: "Payment Method", value: (r: Rec) => (r.status === "Paid" ? String(r.method || "—") : "—") },
                  {
                      key: "paidOn",
                      header: "Payment Date",
                      value: (r: Rec) => (r.paidOn ? formatDate(String(r.paidOn)) : "—"),
                      render: (r: Rec) => (r.paidOn ? formatDate(String(r.paidOn)) : "—"),
                  },
              ]
            : []),
        { key: "status", header: "Status", render: (r) => <StatusBadge value={String(r.status || "Pending")} /> },
    ];

    const pendingTotal = pendingRows.reduce((sum, r) => sum + netOf(r), 0);
    const paidTotal = paidRows.reduce((sum, r) => sum + netOf(r), 0);
    const allTotal = rows.reduce((sum, r) => sum + netOf(r), 0);
    const previewNet = Math.max(0, Number(chargeForm.basic || 0) + Number(chargeForm.allowances || 0) - Number(chargeForm.deductions || 0));

    const exportTitle = mode === "charges" ? "Payroll Charges" : "Payroll Payments";
    const handleExport = (format: ExportFormat) =>
        exportSheet(format, exportTitle, sheetFromColumns(columns, shown.current), `${shown.current.length} of ${rows.length} records`);

    return (
        <div className="operations-page">
            <PageHead
                title={mode === "charges" ? "Payroll Charges" : "Payroll Payments"}
                description={
                    mode === "charges"
                        ? "Charge monthly employee salaries with automatic base salary lookup."
                        : "Disburse pending salary charges and review completed payroll payments."
                }
                onExport={handleExport}
            >
                {mode === "charges" && canCreate && (
                    <button className="btn btn-primary" onClick={openChargeCreate}>
                        <Icon name="plus" size={16} /> {tr("Add Payroll Charge")}
                    </button>
                )}
                {mode === "payments" && canEdit && (
                    <button className="btn btn-primary" onClick={() => openPayModal()} disabled={!pendingRows.length}>
                        <Icon name="money" size={16} /> {tr("Pay Salary")}
                    </button>
                )}
            </PageHead>

            <ModuleTabs group="payroll" />

            <KpiRow
                items={[
                    { label: tr("Total Charged"), value: money(allTotal), tone: "blue", icon: "receipt" },
                    { label: tr("Pending Payment"), value: money(pendingTotal), tone: "amber", icon: "clock" },
                    { label: tr("Total Paid"), value: money(paidTotal), tone: "green", icon: "money" },
                    { label: tr("Pending Entries"), value: pendingRows.length, tone: "purple", icon: "users" },
                ]}
            />

            <DataTable
                rows={visibleRows}
                columns={columns}
                title={exportTitle}
                viewRef={shown}
                selectable={false}
                filters={
                    <div className="parent-filter-group">
                        <DatePicker
                            mode="month"
                            value={periodFilter}
                            onChange={setPeriodFilter}
                            placeholder="All months"
                            ariaLabel="Pay Period"
                        />
                        <SearchSelect
                            value={statusFilter}
                            onChange={setStatusFilter}
                            choices={[
                                { value: "", label: "All Statuses" },
                                { value: "Pending", label: "Pending" },
                                { value: "Paid", label: "Paid" },
                            ]}
                            placeholder="All Statuses"
                        />
                        {(periodFilter || statusFilter) && (
                            <button
                                type="button"
                                className="btn btn-light btn-sm"
                                onClick={() => {
                                    setPeriodFilter("");
                                    setStatusFilter("");
                                }}
                            >
                                {tr("Clear Filters")}
                            </button>
                        )}
                    </div>
                }
                actions={(row) => (
                    <>
                        {row.status !== "Paid" && canEdit && (
                            <button
                                title={tr("Pay Salary")}
                                onClick={() =>
                                    mode === "payments"
                                        ? openPayModal(row)
                                        : navigate(`/payroll/payments?pay=${encodeURIComponent(String(row.id))}`)
                                }
                            >
                                <Icon name="money" size={14} />
                            </button>
                        )}
                        {mode === "charges" && row.status !== "Paid" && canEdit && (
                            <button title={tr("Edit")} onClick={() => openChargeEdit(row)}>
                                <Icon name="edit" size={14} />
                            </button>
                        )}
                        {row.status !== "Paid" && canDelete && (
                            <button className="danger" title={tr("Delete")} onClick={() => setDeleting(row)}>
                                <Icon name="delete" size={14} />
                            </button>
                        )}
                    </>
                )}
            />

            <Modal
                open={chargeOpen}
                onClose={() => setChargeOpen(false)}
                title={editingCharge ? tr("Edit Payroll Charge") : tr("Add Payroll Charge")}
                size="wide"
                footer={
                    <>
                        <button type="button" className="btn btn-cancel" onClick={() => setChargeOpen(false)}>
                            {tr("Cancel")}
                        </button>
                        <button type="submit" className="btn btn-primary" form="payroll-charge-form" disabled={savingCharge}>
                            {savingCharge ? tr("Saving…") : editingCharge ? tr("Save Changes") : tr("Add Payroll Charge")}
                        </button>
                    </>
                }
            >
                <form id="payroll-charge-form" className="form-grid clean-form" onSubmit={saveCharge} noValidate>
                    {chargeError && (
                        <div className="form-errors full">
                            <p>{chargeError}</p>
                        </div>
                    )}
                    <div className="field">
                        <span>{tr("Employee")} <i>*</i></span>
                        <SearchSelect
                            value={chargeForm.employeeId}
                            onChange={chooseEmployee}
                            choices={employeeChoices}
                            placeholder="Select employee"
                            disabled={!!editingCharge}
                        />
                    </div>
                    <div className="field">
                        <span>{tr("Pay Period")} <i>*</i></span>
                        <DatePicker
                            mode="month"
                            value={chargeForm.period}
                            onChange={(period) => setChargeForm((current) => ({ ...current, period }))}
                            ariaLabel="Pay Period"
                        />
                    </div>
                    <label className="field">
                        <span>{tr("Basic Salary")} <i>*</i></span>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={chargeForm.basic}
                            onChange={(e) => setChargeForm((current) => ({ ...current, basic: e.target.value }))}
                            placeholder="0.00"
                        />
                    </label>
                    <label className="field">
                        <span>{tr("Allowances")}</span>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={chargeForm.allowances}
                            onChange={(e) => setChargeForm((current) => ({ ...current, allowances: e.target.value }))}
                            placeholder="0"
                        />
                    </label>
                    <label className="field">
                        <span>{tr("Deductions")}</span>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={chargeForm.deductions}
                            onChange={(e) => setChargeForm((current) => ({ ...current, deductions: e.target.value }))}
                            placeholder="0"
                        />
                    </label>
                    <label className="field">
                        <span>{tr("Net Salary")}</span>
                        <input readOnly disabled value={money(previewNet)} />
                    </label>
                    <label className="field full">
                        <span>{tr("Remarks")}</span>
                        <input
                            value={chargeForm.remarks}
                            onChange={(e) => setChargeForm((current) => ({ ...current, remarks: e.target.value }))}
                            placeholder={tr("Notes")}
                        />
                    </label>
                </form>
            </Modal>

            <Modal
                open={payOpen}
                onClose={() => setPayOpen(false)}
                title={tr("Pay Salary")}
                size="wide"
                footer={
                    <>
                        <button type="button" className="btn btn-cancel" onClick={() => setPayOpen(false)}>
                            {tr("Cancel")}
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            form="payroll-pay-form"
                            disabled={savingPay || !selectedPayroll || !accountChoices.length}
                        >
                            {savingPay ? tr("Saving…") : tr("Pay Salary")}
                        </button>
                    </>
                }
            >
                <form id="payroll-pay-form" className="form-grid clean-form" onSubmit={savePayment} noValidate>
                    {payError && (
                        <div className="form-errors full">
                            <p>{payError}</p>
                        </div>
                    )}
                    <div className="field full">
                        <span>{tr("Payroll Charge")} <i>*</i></span>
                        <SearchSelect
                            value={selectedPayrollId}
                            onChange={setSelectedPayrollId}
                            choices={pendingChoices}
                            placeholder="Select pending payroll"
                        />
                    </div>
                    <label className="field">
                        <span>{tr("Net Salary")}</span>
                        <input readOnly disabled value={selectedPayroll ? money(netOf(selectedPayroll)) : "—"} />
                    </label>
                    <div className="field">
                        <span>{tr("Payment Date")} <i>*</i></span>
                        <DatePicker
                            value={payForm.paidOn}
                            max={todayIso()}
                            onChange={(paidOn) => setPayForm((current) => ({ ...current, paidOn }))}
                            ariaLabel="Payment Date"
                        />
                    </div>
                    <div className="field full">
                        <span>{tr("Finance Account")} <i>*</i></span>
                        <SearchSelect
                            value={payForm.accountId}
                            onChange={(accountId) => setPayForm((current) => ({ ...current, accountId }))}
                            choices={accountChoices}
                            placeholder="Select Finance Account"
                        />
                        {!accountChoices.length && (
                            <small className="field-hint">
                                {tr("Set up an active Finance Account in Payment Settings first.")}
                            </small>
                        )}
                    </div>
                    <label className="field full">
                        <span>{tr("Remarks")}</span>
                        <input
                            value={payForm.remarks}
                            onChange={(e) => setPayForm((current) => ({ ...current, remarks: e.target.value }))}
                            placeholder={tr("Notes")}
                        />
                    </label>
                </form>
            </Modal>

            <DeleteDialog
                open={!!deleting}
                onClose={() => setDeleting(null)}
                title="Delete Payroll Entry"
                message={`Are you sure you want to delete ${deleting ? employeeName(deleting.employeeId) : "this payroll entry"}?`}
                pending={deletingBusy}
                onDelete={() => void removeCharge()}
            />
        </div>
    );
}
