import { Link } from "react-router-dom";
import Avatar from "../../components/Avatar";
import StatusBadge from "../../components/StatusBadge";
import { ordinal, pct } from "../../lib/analytics";
import { formatDate } from "../../lib/schoolData";
import CardHeader from "./CardHeader";
import { DashboardData } from "./useDashboardData";

type Props = { data: DashboardData; className: (id: string) => string };

export function TopStudents({ data, className }: Props) {
    return <section className="card">
        <CardHeader icon="award" tone="pink" title="Top Students"><Link className="card-link" to="/reports/merit-list">View All</Link></CardHeader>
        <div className="card-body list-body">
            {data.ranked.slice(0, 5).map(r => <div key={r.id} className="list-item">
                <Avatar name={r.student.name} photo={r.student.photo}/>
                <div><h6>{r.student.name}</h6><p>{className(r.student.classId)} · {r.id}</p></div>
                <div className="list-end">
                    <b>{pct(r.average)}</b>
                    <span className={`badge badge-soft-${r.position === 1 ? "primary" : "info"}`}>{ordinal(r.position)}</span>
                </div>
            </div>)}
            {!data.ranked.length && <p className="empty-note">No results recorded yet.</p>}
        </div>
    </section>;
}

export function NeedsAttention({ data, className }: Props) {
    return <section className="card">
        <CardHeader icon="alert" tone="orange" title="Needs Attention"><Link className="card-link" to="/reports/chronic-absence">View All</Link></CardHeader>
        <div className="card-body list-body">
            {data.chronic.slice(0, 5).map(({ s, m }) => <div key={s.id} className="list-item">
                <Avatar name={s.name} photo={s.photo}/>
                <div><h6>{s.name}</h6><p>{className(s.classId)} · {m.absent} days absent</p></div>
                <div className="list-end"><span className="badge badge-soft-danger">{pct(m.rate, 0)}</span></div>
            </div>)}
            {!data.chronic.length && <p className="empty-note">No students below 85% attendance.</p>}
        </div>
    </section>;
}

export function RecentAdmissions({ data, className }: Props) {
    return <section className="card">
        <CardHeader icon="plus" tone="teal" title="Recent Admissions"><Link className="card-link" to="/students">View All</Link></CardHeader>
        <div className="card-body list-body">
            {data.recentAdmissions.map(s => <div key={s.id} className="list-item">
                <Avatar name={s.name} photo={s.photo}/>
                <div><h6>{s.name}</h6><p>{className(s.classId)} · {s.gender}</p></div>
                <div className="list-end"><p>{formatDate(s.admissionDate)}</p><StatusBadge value={s.status}/></div>
            </div>)}
        </div>
    </section>;
}
