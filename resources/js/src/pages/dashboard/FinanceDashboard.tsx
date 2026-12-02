import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import Icon, { IconName } from "../../components/Icon";
import type { IRootState } from "../../store";
import { money } from "../../lib/analytics";
import { useT } from "../../lib/i18n";
import { ACADEMIC_YEAR, formatDate, todayIso, useDb } from "../../lib/schoolData";

type MoneyRow = { amount?: number | string; date?: string; status?: string; id: string; [key: string]: unknown };
const total = (rows: MoneyRow[]) => rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
const paid = (value: unknown) => String(value || "").toLowerCase() === "paid";
const inMonth = (value: unknown, month: string) => String(value || "").startsWith(month);

/** A role-focused landing page: accountants see finance work only, never academic or attendance metrics. */
export default function FinanceDashboard() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const { db, version } = useDb();
    const { tr } = useT();
    const metrics = useMemo(() => {
        const today = todayIso();
        const month = today.slice(0, 7);
        const receipts = db.feePayments.filter(row => paid(row.status)) as MoneyRow[];
        const approvedExpenses = db.expenses.filter(row => ["approved", "paid"].includes(String(row.status || "").toLowerCase())) as MoneyRow[];
        const expensePayments = db.expensePayments.filter(row => paid(row.status)) as MoneyRow[];
        const charges = db.studentCharges as Array<MoneyRow & { balance?: number | string }>;
        const payroll = db.payroll as Array<MoneyRow & { basic?: number | string; allowances?: number | string; deductions?: number | string }>;
        const outstanding = charges.reduce((sum, row) => sum + Number(row.balance || 0), 0);
        const pendingPayroll = payroll.filter(row => String(row.status || "").toLowerCase() !== "paid")
            .reduce((sum, row) => sum + Math.max(0, Number(row.basic || 0) + Number(row.allowances || 0) - Number(row.deductions || 0)), 0);
        return {
            today, month, receipts, approvedExpenses, expensePayments, outstanding, pendingPayroll,
            incomeToday: total(receipts.filter(row => String(row.date) === today)),
            incomeMonth: total(receipts.filter(row => inMonth(row.date, month))),
            expenseMonth: total(approvedExpenses.filter(row => inMonth(row.date, month))),
            paidExpensesMonth: total(expensePayments.filter(row => inMonth(row.date, month))),
            recentReceipts: [...receipts].sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 5),
            recentExpenses: [...approvedExpenses].sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 5),
        };
    }, [db, version]); // remote collections update together through this version

    const cards: Array<{ label: string; value: number; helper: string; icon: IconName; tone: string; link: string }> = [
        { label: "Today's Collections", value: metrics.incomeToday, helper: "Receipts received today", icon: "money", tone: "success", link: "/finance/fees" },
        { label: "This Month's Collections", value: metrics.incomeMonth, helper: "Paid student receipts", icon: "chart", tone: "primary", link: "/finance/fees" },
        { label: "Outstanding Charges", value: metrics.outstanding, helper: "Still to be collected", icon: "receipt", tone: "warning", link: "/finance/charges" },
        { label: "This Month's Expenses", value: metrics.expenseMonth, helper: "Approved school expenses", icon: "wallet", tone: "danger", link: "/expenses" },
        { label: "Expense Payments", value: metrics.paidExpensesMonth, helper: "Payments made this month", icon: "file", tone: "info", link: "/expenses/payments" },
        { label: "Pending Payroll", value: metrics.pendingPayroll, helper: "Unpaid salary entries", icon: "calendar", tone: "secondary", link: "/payroll" },
    ];

    return <div className="dashboard finance-dashboard">
        <div className="welcome-row">
            <div><span className="finance-eyebrow"><Icon name="money" size={14}/> {tr("Finance workspace")}</span><h1>{tr(`Welcome, ${user?.name?.split(" ")[0] || "Accountant"}`)}</h1><p>{tr("Track collections, outstanding balances, expenses and payroll for your branch.")}</p></div>
            <div className="welcome-chip"><Icon name="calendar" size={15}/> {tr("Academic Year")} <b>{ACADEMIC_YEAR}</b></div>
        </div>
        <div className="finance-dashboard-grid">{cards.map(card => <Link key={card.label} to={card.link} className={`finance-dashboard-card finance-${card.tone}`}><span><Icon name={card.icon} size={21}/></span><div><p>{tr(card.label)}</p><b>{money(card.value)}</b><small>{tr(card.helper)}</small></div><Icon name="chevron" size={16}/></Link>)}</div>
        <div className="dash-grid halves finance-dashboard-lists">
            <section className="card"><header className="finance-card-header"><div><span className="title-icon bg-success-transparent"><Icon name="money" size={16}/></span><div><h5>{tr("Recent Collections")}</h5><p>{tr("Latest paid student receipts")}</p></div></div><Link to="/finance/fees">{tr("View payments")}</Link></header><div className="finance-rows">{metrics.recentReceipts.length ? metrics.recentReceipts.map(row => <div key={row.id}><div><b>{String(row.id)}</b><small>{formatDate(String(row.date || metrics.today))}</small></div><strong>{money(Number(row.amount || 0))}</strong></div>) : <p className="empty-note">{tr("No paid receipts recorded yet.")}</p>}</div></section>
            <section className="card"><header className="finance-card-header"><div><span className="title-icon bg-danger-transparent"><Icon name="wallet" size={16}/></span><div><h5>{tr("Recent Expenses")}</h5><p>{tr("Latest approved expense records")}</p></div></div><Link to="/expenses">{tr("View expenses")}</Link></header><div className="finance-rows">{metrics.recentExpenses.length ? metrics.recentExpenses.map(row => <div key={row.id}><div><b>{String(row.title || row.id)}</b><small>{formatDate(String(row.date || metrics.today))}</small></div><strong>{money(Number(row.amount || 0))}</strong></div>) : <p className="empty-note">{tr("No approved expenses recorded yet.")}</p>}</div></section>
        </div>
    </div>;
}
