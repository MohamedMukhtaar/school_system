import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import DatePicker from "../../components/DatePicker";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import SearchSelect from "../../components/SearchSelect";
import { useT } from "../../lib/i18n";
import { formatDate } from "../../lib/schoolData";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import {
    buildChildChoices,
    formatMoney,
    ParentFeesPayload,
    ParentPortalGate,
    statusBadgeClass,
    titleCase,
    useParentPortalQuery,
} from "./shared";

export default function ParentFees() {
    const [searchParams] = useSearchParams();
    const [studentId, setStudentId] = useState(() => searchParams.get("student") || "");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [tab, setTab] = useState<"charges" | "payments">("charges");

    const { data, loading, error, reload } = useParentPortalQuery<ParentFeesPayload>(
        "/school/parent/fees",
        { student_id: studentId, from_date: fromDate, to_date: toDate },
    );
    const { tr } = useT();

    const childChoices = useMemo(() => buildChildChoices(data?.children || []), [data?.children]);

    if (loading || error || !data) {
        return <ParentPortalGate loading={loading} error={error} onRetry={() => void reload()} label="Loading fee records…" />;
    }

    const handleExport = (format: ExportFormat) => {
        const selectedChild = data.children.find((child) => child.id === studentId)?.name || "All Children";
        if (tab === "charges") {
            const headers = ["Charge No", "Student", "Fee Type", "Period", "Issue Date", "Due Date", "Total", "Paid", "Balance", "Status"];
            const rows = data.charges.map((charge) => [
                charge.charge_no,
                charge.student || "—",
                charge.fee,
                charge.period || "—",
                charge.issue_date ? formatDate(charge.issue_date) : "—",
                charge.due_date ? formatDate(charge.due_date) : "—",
                charge.total_amount,
                charge.paid_amount,
                charge.balance,
                titleCase(charge.status),
            ]);
            void exportSheet(format, "Parent Fee Charges", { headers, rows }, selectedChild);
            return;
        }
        const headers = ["Receipt No", "Student", "Fee Type", "Charge No", "Payment Date", "Method", "Reference", "Amount"];
        const rows = data.payments.map((payment) => [
            payment.receipt_no,
            payment.student || "—",
            payment.fee,
            payment.charge_no || "—",
            payment.date ? formatDate(payment.date) : "—",
            titleCase(payment.method),
            payment.transaction_id || "—",
            payment.amount,
        ]);
        void exportSheet(format, "Parent Payment Receipts", { headers, rows }, selectedChild);
    };

    const hasFilters = Boolean(studentId || fromDate || toDate);

    return (
        <div className="dashboard parent-portal-page">
            <PageHead
                title="Fees & Payments"
                description="Review billed school fees, remaining balances and payment receipts"
                onExport={handleExport}
                onRefresh={() => void reload()}
            />

            <div className="dash-row">
                <div className="sale-widget bg-primary">
                    <span className="sale-icon"><Icon name="receipt" size={22} /></span>
                    <div>
                        <p>{tr("Total Charged")}</p>
                        <div className="sale-value">
                            <h4>{formatMoney(data.summary.charged)}</h4>
                            <span className="badge badge-soft-light">{data.charges.length}</span>
                        </div>
                    </div>
                </div>
                <div className="sale-widget bg-teal">
                    <span className="sale-icon"><Icon name="money" size={22} /></span>
                    <div>
                        <p>{tr("Total Paid")}</p>
                        <div className="sale-value">
                            <h4>{formatMoney(data.summary.paid)}</h4>
                            <span className="badge badge-soft-light">{data.payments.length}</span>
                        </div>
                    </div>
                </div>
                <div className="sale-widget bg-secondary">
                    <span className="sale-icon"><Icon name="wallet" size={22} /></span>
                    <div>
                        <p>{tr("Outstanding Balance")}</p>
                        <div className="sale-value">
                            <h4>{formatMoney(data.summary.outstanding)}</h4>
                            <span className="badge badge-soft-light">{data.summary.open_charges}</span>
                        </div>
                    </div>
                </div>
                <div className="sale-widget bg-info">
                    <span className="sale-icon"><Icon name="award" size={22} /></span>
                    <div>
                        <p>{tr("Discounts Applied")}</p>
                        <div className="sale-value">
                            <h4>{formatMoney(data.summary.discounts)}</h4>
                            <span className="badge badge-soft-light">{tr("Approved")}</span>
                        </div>
                    </div>
                </div>
            </div>

            <section className="card">
                <div className="parent-filter-bar parent-filter-between">
                    <div className="online-student-tabs parent-inline-tabs">
                        <button type="button" className={tab === "charges" ? "active" : ""} onClick={() => setTab("charges")}>
                            {tr("Fee Charges")} <span>{data.charges.length}</span>
                        </button>
                        <button type="button" className={tab === "payments" ? "active" : ""} onClick={() => setTab("payments")}>
                            {tr("Payment History")} <span>{data.payments.length}</span>
                        </button>
                    </div>
                    <div className="parent-filter-group">
                        <div className="parent-filter-field">
                            <span>{tr("Child")}</span>
                            <SearchSelect
                                value={studentId}
                                onChange={setStudentId}
                                choices={childChoices}
                                placeholder="All Children"
                            />
                        </div>
                        <div className="parent-filter-field parent-filter-dates-field">
                            <span>{tr("Date Range")}</span>
                            <div className="charge-date-range" aria-label={tr("Date Range")}>
                                <DatePicker
                                    value={fromDate}
                                    max={toDate || undefined}
                                    onChange={setFromDate}
                                    placeholder="From date"
                                    ariaLabel="From date"
                                />
                                <span>{tr("to")}</span>
                                <DatePicker
                                    value={toDate}
                                    min={fromDate || undefined}
                                    onChange={setToDate}
                                    placeholder="To date"
                                    ariaLabel="To date"
                                />
                            </div>
                        </div>
                        {hasFilters && (
                            <button
                                type="button"
                                className="btn btn-light btn-sm"
                                onClick={() => {
                                    setStudentId("");
                                    setFromDate("");
                                    setToDate("");
                                }}
                            >
                                {tr("Clear Filters")}
                            </button>
                        )}
                    </div>
                </div>

                <div className="card-body">
                    {tab === "charges" ? (
                        data.charges.length ? (
                            <div className="table-responsive">
                                <table className="dash-table">
                                    <thead>
                                        <tr>
                                            <th>{tr("Charge No")}</th>
                                            <th>{tr("Student")}</th>
                                            <th>{tr("Fee")}</th>
                                            <th>{tr("Period")}</th>
                                            <th>{tr("Due Date")}</th>
                                            <th>{tr("Total")}</th>
                                            <th>{tr("Paid")}</th>
                                            <th>{tr("Balance")}</th>
                                            <th>{tr("Status")}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.charges.map((charge) => (
                                            <tr key={charge.id}>
                                                <td><b>{charge.charge_no}</b></td>
                                                <td>{charge.student || "—"}</td>
                                                <td>{charge.fee}</td>
                                                <td>{charge.period || "—"}</td>
                                                <td>{charge.due_date ? formatDate(charge.due_date) : "—"}</td>
                                                <td>{formatMoney(charge.total_amount)}</td>
                                                <td className="text-success">{formatMoney(charge.paid_amount)}</td>
                                                <td>
                                                    <b className={charge.balance > 0 ? "text-danger" : "text-success"}>
                                                        {formatMoney(charge.balance)}
                                                    </b>
                                                </td>
                                                <td>
                                                    <span className={statusBadgeClass(charge.status)}>
                                                        {tr(titleCase(charge.status))}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="empty-note">{tr("No fee charges recorded for the selected filters.")}</p>
                        )
                    ) : data.payments.length ? (
                        <div className="table-responsive">
                            <table className="dash-table">
                                <thead>
                                    <tr>
                                        <th>{tr("Receipt No")}</th>
                                        <th>{tr("Student")}</th>
                                        <th>{tr("Fee")}</th>
                                        <th>{tr("Charge No")}</th>
                                        <th>{tr("Date")}</th>
                                        <th>{tr("Method")}</th>
                                        <th>{tr("Amount")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.payments.map((payment) => (
                                        <tr key={payment.id}>
                                            <td><b>{payment.receipt_no}</b></td>
                                            <td>{payment.student || "—"}</td>
                                            <td>{payment.fee}</td>
                                            <td>{payment.charge_no || "—"}</td>
                                            <td>{payment.date ? formatDate(payment.date) : "—"}</td>
                                            <td>
                                                {titleCase(payment.method)}
                                                {payment.transaction_id ? ` (${payment.transaction_id})` : ""}
                                            </td>
                                            <td><b className="text-success">{formatMoney(payment.amount)}</b></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="empty-note">{tr("No payments recorded for the selected filters yet.")}</p>
                    )}
                </div>
            </section>
        </div>
    );
}
