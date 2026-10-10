import { Link } from "react-router-dom";
import Icon, { IconName } from "../../components/Icon";
import { money } from "../../lib/analytics";
import { DashboardData } from "./useDashboardData";

/** Income / expense / receivable / payable tiles linking to their finance pages. */
export default function FinanceTiles({ data }: { data: DashboardData }) {
    const tiles = [
        { label: "Today Income", value: data.income.today.total, icon: "money" as IconName, tone: "success", link: "/finance/fees" },
        { label: "Weekly Income", value: data.income.week.total, icon: "chart" as IconName, tone: "success", link: "/finance/fees" },
        { label: "Monthly Income", value: data.income.month.total, icon: "calendar" as IconName, tone: "success", link: "/reports/fee-collection" },
        { label: "A/R — Receivable", value: data.outstanding, icon: "users" as IconName, tone: "info", link: "/reports/fee-defaulters" },
        { label: "Today Expense", value: data.expense.today.total, icon: "file" as IconName, tone: "danger", link: "/expenses" },
        { label: "Weekly Expense", value: data.expense.week.total, icon: "chart" as IconName, tone: "danger", link: "/expenses" },
        { label: "Monthly Expense", value: data.expense.month.total, icon: "calendar" as IconName, tone: "danger", link: "/expenses" },
        { label: "A/P — Payable", value: data.payable.total, icon: "alert" as IconName, tone: "warning", link: "/expenses/payments" },
    ];
    return <div className="stat-grid-finance">
        {tiles.map(w => <Link key={w.label} to={w.link} className={`stat-tile stat-${w.tone}`}>
            <span className="stat-icon"><Icon name={w.icon} size={20}/></span>
            <div className="stat-copy"><p>{w.label}</p><h4>{money(w.value)}</h4></div>
        </Link>)}
    </div>;
}
