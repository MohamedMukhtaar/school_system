import { ReactNode, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { IRootState } from "../store";
import Icon, { IconName } from "../components/Icon";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import { computeResults, money, ordinal, pct } from "../lib/analytics";
import { ACADEMIC_YEAR, formatDate, studentMetrics, todayIso, useDb } from "../lib/schoolData";

type Range = 5 | 10 | 20;
const shortDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { day: "2-digit", month: "short" });

function CardHeader({ icon, tone, title, children }: { icon: IconName; tone: string; title: string; children?: ReactNode }) {
    return <div className="card-header"><div className="card-title-wrap"><span className={`title-icon bg-${tone}-transparent`}><Icon name={icon} size={16}/></span><h5 className="card-title">{title}</h5></div>{children}</div>;
}

export default function Home() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const { db, version } = useDb();
    const [range, setRange] = useState<Range>(10);

    const data = useMemo(() => {
        const { students, teachers, staff, classes, attendance, feePayments, expenses, expensePayments, exams, results, grades, academicYears } = db;
        const active = students.filter(s => s.status === "Active");
        const yearStart = String(academicYears.find(y => y.id === ACADEMIC_YEAR)?.startDate || "2026-09-01");
        const month = todayIso().slice(0, 7);

        // attendance by day (most recent recorded days)
        const dates = [...new Set(attendance.map(a => a.date))].sort();
        const byDate = new Map<string, { present: number; absent: number; late: number; excused: number }>();
        attendance.forEach(a => {
            const d = byDate.get(a.date) || { present: 0, absent: 0, late: 0, excused: 0 };
            if (a.status === "Present") d.present++; else if (a.status === "Late") d.late++; else if (a.status === "Absent") d.absent++; else d.excused++;
            byDate.set(a.date, d);
        });
        const marked = (d: string) => { const x = byDate.get(d)!; return x.present + x.late + x.absent + x.excused; };
        const full = dates.filter(d => marked(d) >= active.length * 0.5);
        const latest = full[full.length - 1] ?? dates[dates.length - 1], previous = full[full.length - 2];
        const rateOn = (d?: string) => { const x = d ? byDate.get(d) : undefined; return x ? (x.present + x.late) / Math.max(1, x.present + x.late + x.absent + x.excused) * 100 : 0; };

        // fees and expenses
        const metrics = active.map(s => ({ s, m: studentMetrics(s) }));
        const paid = feePayments.filter(p => p.status === "Paid");
        const approved = expenses.filter(e => e.status === "Approved");
        // income = fee receipts, expense = approved expenses; week = last 7 days including today
        const todayDate = todayIso();
        const weekStart = (() => { const d = new Date(todayDate + "T00:00:00"); d.setDate(d.getDate() - 6); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
        const sumBetween = (list: typeof paid, from: string, to: string) => { const hit = list.filter(x => String(x.date) >= from && String(x.date) <= to); return { total: hit.reduce((a, x) => a + Number(x.amount || 0), 0), count: hit.length }; };
        const monthEnd = `${month}-31`;
        // A/P: approved or pending expenses not yet covered by a paid expense payment
        const settled = new Map<string, number>();
        expensePayments.filter(p => p.status === "Paid").forEach(p => settled.set(String(p.expenseId), (settled.get(String(p.expenseId)) || 0) + Number(p.amount || 0)));
        const payables = expenses.filter(e => e.status !== "Rejected").map(e => Math.max(0, Number(e.amount || 0) - (settled.get(e.id) || 0))).filter(b => b > 0);

        // results — latest exam that has marks
        const exam = [...exams].reverse().find(e => results.some(r => r.examId === e.id));
        const ranked = computeResults(exam, active, results, grades);
        const classPerf = classes.map(c => { const list = ranked.filter(r => r.student.classId === c.id); return { name: c.name, avg: list.reduce((a, r) => a + r.average, 0) / Math.max(1, list.length), n: list.length }; }).filter(c => c.n).sort((a, b) => b.avg - a.avg);

        return {
            active, teachers: teachers.filter(t => t.status === "Active"), staff: staff.filter(s => s.status === "Active"), classes,
            male: active.filter(s => s.gender === "Male").length, female: active.filter(s => s.gender === "Female").length,
            newAdmissions: students.filter(s => s.admissionDate >= yearStart).length,
            latest, today: latest ? byDate.get(latest)! : { present: 0, absent: 0, late: 0, excused: 0 }, rate: rateOn(latest), rateChange: rateOn(latest) - rateOn(previous),
            series: (full.length ? full : dates).map(d => ({ date: d, ...byDate.get(d)! })),
            outstanding: metrics.reduce((a, x) => a + x.m.balance, 0),
            income: { today: sumBetween(paid, todayDate, todayDate), week: sumBetween(paid, weekStart, todayDate), month: sumBetween(paid, `${month}-01`, monthEnd) },
            expense: { today: sumBetween(approved, todayDate, todayDate), week: sumBetween(approved, weekStart, todayDate), month: sumBetween(approved, `${month}-01`, monthEnd) },
            payable: { total: payables.reduce((a, b) => a + b, 0), count: payables.length },
            exam, ranked, classPerf,
            chronic: metrics.filter(x => x.m.schoolDays && x.m.rate < 85).sort((a, b) => a.m.rate - b.m.rate),
            recentAdmissions: [...students].sort((a, b) => b.admissionDate.localeCompare(a.admissionDate)).slice(0, 5),
            recentPayments: paid.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6),
        };
    }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

    const className = (id: string) => db.classes.find(c => c.id === id)?.name || id;
    const studentName = (id: string) => db.students.find(s => s.id === id)?.name || id;
    const series = data.series.slice(-range);
    const peak = Math.max(1, ...series.map(d => d.present + d.late + d.absent + d.excused));
    const gridSteps = [1, 0.75, 0.5, 0.25, 0];
    const genderTotal = Math.max(1, data.male + data.female);

    return <div className="dashboard">
        <div className="welcome-row">
            <div><h1>Welcome, {user?.name?.split(" ")[0] || "Admin"}</h1><p>You have <span className="text-primary fw-bold">{data.today.present + data.today.late}</span> students present on {data.latest ? formatDate(data.latest) : "the last school day"}</p></div>
            <div className="welcome-chip"><Icon name="calendar" size={15}/> Academic Year <b>{ACADEMIC_YEAR}</b></div>
        </div>


        <div className="dash-row sale-row">
            {[
                { tone: "primary", icon: "users" as IconName, label: "Total Students", value: data.active.length.toLocaleString(), badge: `+${data.newAdmissions} new` },
                { tone: "secondary", icon: "roles" as IconName, label: "Teachers & Staff", value: `${data.teachers.length + data.staff.length}`, badge: `${data.teachers.length} teachers` },
                { tone: "teal", icon: "school" as IconName, label: "Classes", value: `${data.classes.length}`, badge: `${new Set(data.classes.map(c => c.level)).size} levels` },
                { tone: "info", icon: "calendar" as IconName, label: "Attendance Rate", value: pct(data.rate), badge: `${data.rateChange >= 0 ? "+" : ""}${data.rateChange.toFixed(1)}%` },
            ].map(w => <div key={w.label} className={`sale-widget bg-${w.tone}`}>
                <span className="sale-icon"><Icon name={w.icon} size={22}/></span>
                <div><p>{w.label}</p><div className="sale-value"><h4>{w.value}</h4><span className="badge badge-soft-light">{w.badge}</span></div></div>
            </div>)}
        </div>

        <div className="stat-grid-finance">
            {[
                { label: "Today Income", value: data.income.today.total, icon: "money" as IconName, tone: "success", link: "/finance/fees" },
                { label: "Weekly Income", value: data.income.week.total, icon: "chart" as IconName, tone: "success", link: "/finance/fees" },
                { label: "Monthly Income", value: data.income.month.total, icon: "calendar" as IconName, tone: "success", link: "/reports/fee-collection" },
                { label: "A/R — Receivable", value: data.outstanding, icon: "users" as IconName, tone: "info", link: "/reports/fee-defaulters" },
                { label: "Today Expense", value: data.expense.today.total, icon: "file" as IconName, tone: "danger", link: "/expenses" },
                { label: "Weekly Expense", value: data.expense.week.total, icon: "chart" as IconName, tone: "danger", link: "/expenses" },
                { label: "Monthly Expense", value: data.expense.month.total, icon: "calendar" as IconName, tone: "danger", link: "/expenses" },
                { label: "A/P — Payable", value: data.payable.total, icon: "alert" as IconName, tone: "warning", link: "/expenses/payments" },
            ].map(w => <Link key={w.label} to={w.link} className={`stat-tile stat-${w.tone}`}>
                <span className="stat-icon"><Icon name={w.icon} size={20}/></span>
                <div className="stat-copy"><p>{w.label}</p><h4>{money(w.value)}</h4></div>
            </Link>)}
        </div>

        <div className="dash-grid main">
            <section className="card">
                <CardHeader icon="chart" tone="primary" title="Attendance Overview">
                    <div className="btn-group">{([[5, "1W"], [10, "2W"], [20, "1M"]] as [Range, string][]).map(([n, l]) => <button key={n} className={range === n ? "active" : ""} onClick={() => setRange(n)}>{l}</button>)}</div>
                </CardHeader>
                <div className="card-body">
                    <div className="chart-totals">
                        <div><p><i className="dot primary-light"/>Present</p><h4>{series.reduce((a, d) => a + d.present + d.late, 0).toLocaleString()}</h4></div>
                        <div><p><i className="dot primary"/>Absent</p><h4>{series.reduce((a, d) => a + d.absent, 0).toLocaleString()}</h4></div>
                        <div><p><i className="dot secondary"/>Excused</p><h4>{series.reduce((a, d) => a + d.excused, 0).toLocaleString()}</h4></div>
                    </div>
                    <div className="stack-chart">
                        <div className="stack-grid">{gridSteps.map(s => <span key={s}><em>{Math.round(peak * s)}</em></span>)}</div>
                        <div className="stack-bars">{series.map(d => { const total = d.present + d.late + d.absent + d.excused; return <div key={d.date} className="stack-col" title={`${formatDate(d.date)}: ${d.present + d.late} present, ${d.absent} absent, ${d.excused} excused`}>
                            <div className="stack" style={{ height: `${total / peak * 100}%` }}>
                                <i className="excused" style={{ flex: d.excused }}/><i className="absent" style={{ flex: d.absent }}/><i className="present" style={{ flex: d.present + d.late }}/>
                            </div><small>{shortDate(d.date)}</small></div>; })}</div>
                    </div>
                </div>
            </section>
            <section className="card">
                <CardHeader icon="dashboard" tone="info" title="Overall Information"/>
                <div className="card-body">
                    <div className="info-items">
                        <div className="info-item"><Icon name="users" size={22}/><p>Students</p><h5>{data.active.length}</h5></div>
                        <div className="info-item orange"><Icon name="roles" size={22}/><p>Teachers</p><h5>{data.teachers.length}</h5></div>
                        <div className="info-item teal"><Icon name="school" size={22}/><p>Staff</p><h5>{data.staff.length}</h5></div>
                    </div>
                </div>
                <div className="card-footer">
                    <div className="footer-title"><h5>Students Overview</h5><Link to="/reports/enrollment">View Report</Link></div>
                    <div className="overview-row">
                        <div className="radial" style={{ background: `conic-gradient(#fe9f43 0 ${data.male / genderTotal * 100}%, #0e9384 0 100%)` }}><div><b>{data.active.length}</b><small>Total</small></div></div>
                        <div className="overview-stat"><h4>{data.male}</h4><p className="text-primary">Male</p><span className="badge badge-soft-primary">{pct(data.male / genderTotal * 100, 0)}</span></div>
                        <div className="overview-stat"><h4>{data.female}</h4><p className="text-teal">Female</p><span className="badge badge-soft-teal">{pct(data.female / genderTotal * 100, 0)}</span></div>
                    </div>
                </div>
            </section>
        </div>

        <div className="dash-grid thirds">
            <section className="card">
                <CardHeader icon="award" tone="pink" title="Top Students"><Link className="card-link" to="/reports/merit-list">View All</Link></CardHeader>
                <div className="card-body list-body">{data.ranked.slice(0, 5).map(r => <div key={r.id} className="list-item">
                    <Avatar name={r.student.name} photo={r.student.photo}/><div><h6>{r.student.name}</h6><p>{className(r.student.classId)} · {r.id}</p></div><div className="list-end"><b>{pct(r.average)}</b><span className={`badge badge-soft-${r.position === 1 ? "primary" : "info"}`}>{ordinal(r.position)}</span></div>
                </div>)}{!data.ranked.length && <p className="empty-note">No results recorded yet.</p>}</div>
            </section>
            <section className="card">
                <CardHeader icon="alert" tone="orange" title="Needs Attention"><Link className="card-link" to="/reports/chronic-absence">View All</Link></CardHeader>
                <div className="card-body list-body">{data.chronic.slice(0, 5).map(({ s, m }) => <div key={s.id} className="list-item">
                    <Avatar name={s.name} photo={s.photo}/><div><h6>{s.name}</h6><p>{className(s.classId)} · {m.absent} days absent</p></div><div className="list-end"><span className="badge badge-soft-danger">{pct(m.rate, 0)}</span></div>
                </div>)}{!data.chronic.length && <p className="empty-note">No students below 85% attendance.</p>}</div>
            </section>
            <section className="card">
                <CardHeader icon="plus" tone="teal" title="Recent Admissions"><Link className="card-link" to="/students">View All</Link></CardHeader>
                <div className="card-body list-body">{data.recentAdmissions.map(s => <div key={s.id} className="list-item">
                    <Avatar name={s.name} photo={s.photo}/><div><h6>{s.name}</h6><p>{className(s.classId)} · {s.gender}</p></div><div className="list-end"><p>{formatDate(s.admissionDate)}</p><StatusBadge value={s.status}/></div>
                </div>)}</div>
            </section>
        </div>

        <div className="dash-grid halves">
            <section className="card">
                <CardHeader icon="money" tone="success" title="Recent Fee Payments"><Link className="card-link" to="/finance/fees">View All</Link></CardHeader>
                <div className="table-responsive"><table className="table dash-table"><thead><tr><th>Receipt</th><th>Student</th><th>Fee Type</th><th>Date</th><th>Amount</th></tr></thead>
                    <tbody>{data.recentPayments.map(p => <tr key={p.id}><td><span className="record-id">{p.id}</span></td><td><b className="text-title">{studentName(String(p.studentId))}</b><small className="d-block">{p.method}</small></td><td>{p.feeType}</td><td>{formatDate(String(p.date))}</td><td className="text-title fw-bold">{money(Number(p.amount))}</td></tr>)}</tbody></table></div>
            </section>
            <section className="card">
                <CardHeader icon="chart" tone="primary" title="Class Performance"><span className="card-sub">{data.exam?.name}</span></CardHeader>
                <div className="card-body perf-list">{data.classPerf.map(c => <div key={c.name} className="perf-row"><span>{c.name}</span><div className="progress"><i style={{ width: `${c.avg}%` }} className={c.avg < 60 ? "low" : c.avg < 70 ? "mid" : ""}/></div><b>{pct(c.avg)}</b></div>)}</div>
            </section>
        </div>
    </div>;
}
