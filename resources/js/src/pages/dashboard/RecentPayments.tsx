import { Link } from "react-router-dom";
import { money } from "../../lib/analytics";
import { formatDate } from "../../lib/schoolData";
import CardHeader from "./CardHeader";
import { DashboardData } from "./useDashboardData";

/** Latest paid fee receipts. */
export default function RecentPayments({ data, studentName }: { data: DashboardData; studentName: (id: string) => string }) {
    return <section className="card">
        <CardHeader icon="money" tone="success" title="Recent Fee Payments"><Link className="card-link" to="/finance/fees">View All</Link></CardHeader>
        <div className="table-responsive">
            <table className="table dash-table">
                <thead><tr><th>Receipt</th><th>Student</th><th>Fee Type</th><th>Date</th><th>Amount</th></tr></thead>
                <tbody>
                    {data.recentPayments.map(p => <tr key={p.id}>
                        <td><span className="record-id">{p.id}</span></td>
                        <td><b className="text-title">{studentName(String(p.studentId))}</b><small className="d-block">{p.method}</small></td>
                        <td>{p.feeType}</td>
                        <td>{formatDate(String(p.date))}</td>
                        <td className="text-title fw-bold">{money(Number(p.amount))}</td>
                    </tr>)}
                </tbody>
            </table>
        </div>
    </section>;
}
