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
const change = (now: number, before: number) => before ? ((now - before) / before) * 100 : 0;

function Trend({ value, suffix = "vs last month" }: { value: number; suffix?: string }) {
    const up = value >= 0;
    return <p className="trend-line"><span className={up ? "text-success" : "text-danger"}>{up ? "+" : ""}{value.toFixed(1)}%</span> {suffix}</p>;
}

function CardHeader({ icon, tone, title, children }: { icon: IconName; tone: string; title: string; children?: ReactNode }) {
    return <div className="card-header"><div className="card-title-wrap"><span className={`title-icon bg-${tone}-transparent`}><Icon name={icon} size={16}/></span><h5 className="card-title">{title}</h5></div>{children}</div>;
}

export default function Home() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const { db, version } = useDb();
    const [range, setRange] = useState<Range>(10);

    const data = useMemo(() => {
        const { students, teachers, staff, classes, attendance, feePayments, expenses, exams, results, grades, events, examSchedules, academicYears } = db;
        const active = students.filter(s => s.status === "Active");
        const yearStart = String(academicYears.find(y => y.id === ACADEMIC_YEAR)?.startDate || "2026-09-01");
        const month = todayIso().slice(0, 7);
        const [y, m] = month.split("-").map(Number);
        const lastMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;

        // attendance by day (most recent recorded days)
        const dates = [...new Set(attendance.map(a => a.date))].sort();
        const byDate = new Map<string, { present: number; absent: number; late: number; excused: number }>();
        attendance.forEach(a => {
            const d = byDate.get(a.date) || { present: 0, absent: 0, late: 0, excused: 0 };
            if (a.status === "Present") d.present++; else if (a.status === "Late") d.late++; else if (a.status === "Absent") d.absent++; else d.excused++;
            byDate.set(a.date, d);
        });
        const latest = dates[dates.length - 1], previous = dates[dates.length - 2];
        const rateOn = (d?: string) => { const x = d ? byDate.get(d) : undefined; return x ? (x.present + x.late) / Math.max(1, x.present + x.late + x.absent + x.excused) * 100 : 0; };

        // fees and expenses
        const metrics = active.map(s => ({ s, m: studentMetrics(s) }));
        const expected = metrics.reduce((a, x) => a + x.m.expected, 0);
        const paid = feePayments.filter(p => p.status === "Paid");
        const collected = paid.reduce((a, p) => a + Number(p.amount), 0);
        const inMonth = (list: typeof paid, m: string) => list.filter(p => String(p.date).startsWith(m)).reduce((a, p) => a + Number(p.amount), 0);
        const approved = expenses.filter(e => e.status === "Approved");
        const defaulters = metrics.filter(x => x.m.balance > 0);

        // results — latest exam that has marks
        const exam = [...exams].reverse().find(e => results.some(r => r.examId === e.id));
        const ranked = computeResults(exam, active, results, grades);
        const passRate = ranked.filter(r => r.passed).length / Math.max(1, ranked.length) * 100;
        const classPerf = classes.map(c => { const list = ranked.filter(r => r.student.classId === c.id); return { name: c.name, avg: list.reduce((a, r) => a + r.average, 0) / Math.max(1, list.length), n: list.length }; }).filter(c => c.n).sort((a, b) => b.avg - a.avg);

        const upcoming = [
            ...events.filter(e => String(e.date) >= todayIso() && e.status !== "Cancelled").map(e => ({ date: String(e.date), title: String(e.title), sub: `${e.venue} · ${e.startTime || ""}`, tag: "Event" })),
            ...[...new Set(examSchedules.filter(s => String(s.date) >= todayIso()).map(s => `${s.examId}|${s.date}`))].map(key => { const [examId, date] = key.split("|"); return { date, title: exams.find(e => e.id === examId)?.name || examId, sub: `${examSchedules.filter(s => s.examId === examId && s.date === date).length} papers`, tag: "Exam" }; }),
        ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);

        return {
            active, teachers: teachers.filter(t => t.status === "Active"), staff: staff.filter(s => s.status === "Active"), classes,
            male: active.filter(s => s.gender === "Male").length, female: active.filter(s => s.gender === "Female").length,
            newAdmissions: students.filter(s => s.admissionDate >= yearStart).length,
            latest, today: latest ? byDate.get(latest)! : { present: 0, absent: 0, late: 0, excused: 0 }, rate: rateOn(latest), rateChange: rateOn(latest) - rateOn(previous),
            series: dates.map(d => ({ date: d, ...byDate.get(d)! })),
            expected, collected, outstanding: metrics.reduce((a, x) => a + x.m.balance, 0), defaulters,
            collectedMonth: inMonth(paid, month), collectedChange: change(inMonth(paid, month), inMonth(paid, lastMonth)),
            expenseMonth: approved.filter(e => String(e.date).startsWith(month)).reduce((a, e) => a + Number(e.amount), 0),
            expenseChange: change(approved.filter(e => String(e.date).startsWith(month)).reduce((a, e) => a + Number(e.amount), 0), approved.filter(e => String(e.date).startsWith(lastMonth)).reduce((a, e) => a + Number(e.amount), 0)),
            exam, ranked, passRate, classPerf,
            gradeMix: grades.map(g => ({ label: g.id, value: ranked.filter(r => r.grade.id === g.id).length })),
            chronic: metrics.filter(x => x.m.schoolDays && x.m.rate < 85).sort((a, b) => a.m.rate - b.m.rate),
            recentAdmissions: [...students].sort((a, b) => b.admissionDate.localeCompare(a.admissionDate)).slice(0, 5),
            recentPayments: paid.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6),
            upcoming,
        };
    }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

    const className = (id: string) => db.classes.find(c => c.id === id)?.name || id;
    const studentName = (id: string) => db.students.find(s => s.id === id)?.name || id;
    const series = data.series.slice(-range);
    const peak = Math.max(1, ...series.map(d => d.present + d.late + d.absent + d.excused));
    const gridSteps = [1, 0.75, 0.5, 0.25, 0];
    const genderTotal = Math.max(1, data.male + data.female);
    const donutColors = ["#fe9f43", "#092c4c", "#0e9384", "#155eef", "#ff0000", "#a6aaaf"];
    let offset = 0;
    const gradeTotal = Math.max(1, data.gradeMix.reduce((a, g) => a + g.value, 0));
    const gradeStops = data.gradeMix.map((g, i) => { const from = offset; offset += g.value / gradeTotal * 100; return `${donutColors[i % donutColors.length]} ${from}% ${offset}%`; }).join(",");

    return <div className="dashboard">
        <div className="welcome-row">
            <div><h1>Welcome, {user?.name?.split(" ")[0] || "Admin"}</h1><p>You have <span className="text-primary fw-bold">{data.today.present + data.today.late}</span> students present on {data.latest ? formatDate(data.latest) : "the last school day"}</p></div>
            <div className="welcome-chip"><Icon name="calendar" size={15}/> Academic Year <b>{ACADEMIC_YEAR}</b></div>
        </div>

        {data.defaulters.length > 0 && <div className="alert-orange"><Icon name="alert" size={16}/><span><b>{data.defaulters.length} students</b> have outstanding fees totalling <b>{money(data.outstanding)}</b>. </span><Link to="/reports/fee-defaulters">View defaulters</Link></div>}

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

        <div className="dash-row revenue-row">
            {[
                { label: "Fees Collected", value: money(data.collected), icon: "money" as IconName, tone: "teal", trend: data.collectedChange, link: "/finance/fees" },
                { label: "Outstanding Fees", value: money(data.outstanding), icon: "alert" as IconName, tone: "orange", note: `${pct(data.collected / Math.max(1, data.expected) * 100)} collected`, link: "/reports/fee-defaulters" },
                { label: "Expenses This Month", value: money(data.expenseMonth), icon: "file" as IconName, tone: "danger", trend: data.expenseChange, link: "/expenses" },
                { label: `Pass Rate · ${data.exam?.name || "No exam"}`, value: pct(data.passRate, 0), icon: "award" as IconName, tone: "indigo", note: `${data.ranked.length} students assessed`, link: "/exams/results" },
            ].map(w => <div key={w.label} className="revenue-widget card">
                <div className="revenue-top"><div><h4>{w.value}</h4><p>{w.label}</p></div><span className={`revenue-icon bg-${w.tone}-transparent`}><Icon name={w.icon} size={18}/></span></div>
                <div className="revenue-bottom">{w.trend !== undefined ? <Trend value={w.trend}/> : <p className="trend-line">{w.note}</p>}<Link to={w.link}>View All</Link></div>
            </div>)}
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

        <div className="dash-grid halves">
            <section className="card">
                <CardHeader icon="award" tone="indigo" title="Grade Distribution"><span className="card-sub">{data.exam?.name}</span></CardHeader>
                <div className="card-body donut-body">
                    <div className="radial large" style={{ background: `conic-gradient(${gradeStops || "#e6eaed 0 100%"})` }}><div><b>{data.ranked.length}</b><small>Students</small></div></div>
                    <div className="legend-list">{data.gradeMix.map((g, i) => <p key={g.label}><i style={{ background: donutColors[i % donutColors.length] }}/>Grade {g.label}<b>{g.value}</b></p>)}</div>
                </div>
            </section>
            <section className="card">
                <CardHeader icon="calendar" tone="secondary" title="Upcoming Exams & Events"><Link className="card-link" to="/communication/events">View All</Link></CardHeader>
                <div className="card-body list-body">{data.upcoming.map(u => <div key={u.title + u.date} className="list-item">
                    <span className="date-tile"><b>{new Date(u.date + "T00:00:00").getDate()}</b>{new Date(u.date + "T00:00:00").toLocaleDateString("en-US", { month: "short" })}</span>
                    <div><h6>{u.title}</h6><p>{u.sub}</p></div><div className="list-end"><span className={`badge badge-soft-${u.tag === "Exam" ? "primary" : "info"}`}>{u.tag}</span></div>
                </div>)}{!data.upcoming.length && <p className="empty-note">Nothing scheduled.</p>}</div>
            </section>
        </div>
    </div>;
}
