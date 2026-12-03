import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Icon, { IconName } from "../../components/Icon";
import { pct } from "../../lib/analytics";
import { useT } from "../../lib/i18n";
import { ACADEMIC_YEAR, formatDate } from "../../lib/schoolData";
import type { IRootState } from "../../store";
import axiosInstance from "../../utils/axios";

type ParentChild = {
    id: string;
    name: string;
    admission_no: string | null;
    photo: string | null;
    status: string;
    class: string;
    outstanding: number;
    charges: number;
    attendance_present: number;
    attendance_total: number;
    attendance_rate: number | null;
};

type ParentPayment = {
    id: string;
    student: string | null;
    fee: string;
    amount: number;
    date: string | null;
};

type ParentResult = {
    id: string;
    student: string | null;
    exam: string | null;
    subject: string | null;
    marks: number;
    max_marks: number;
    percentage: number;
    grade: string | null;
    passed: boolean;
};

type ParentNotice = {
    id: string;
    title: string;
    body: string | null;
    date: string | null;
};

type ParentDashboardPayload = {
    parent: { name: string; phone: string | null };
    summary: {
        children: number;
        outstanding: number;
        payments: number;
        attendance_rate: number | null;
    };
    children: ParentChild[];
    recent_payments: ParentPayment[];
    recent_results: ParentResult[];
    notices: ParentNotice[];
};

const formatCurrency = (value: number) =>
    `$${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const initialsOf = (name: string) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("") || "ST";

const statusBadgeClass = (status: string) => {
    const normalized = String(status || "").toLowerCase();
    if (normalized === "active") return "badge badge-soft-success";
    if (normalized === "suspended" || normalized === "inactive" || normalized === "dropped") {
        return "badge badge-soft-danger";
    }
    return "badge badge-soft-info";
};

/** Role-focused portal for guardians: shows only children linked to the signed-in responsible account. */
export default function ParentDashboard() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const { tr } = useT();
    const [data, setData] = useState<ParentDashboardPayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await axiosInstance.get("/school/parent/dashboard");
            setData(response.data?.data ?? null);
        } catch (err: any) {
            setError(err?.message || "Could not load the parent portal right now.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    if (loading) {
        return (
            <div className="data-gate" role="status" aria-live="polite">
                <span className="data-gate-spinner" />
                <b>{tr("Loading parent portal…")}</b>
                <small>{tr("Fetching your family's records")}</small>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="panel teacher-link-warning parent-portal-warning">
                <h2>{tr("Parent portal unavailable")}</h2>
                <p>{error ? tr(error) : tr("This account is not linked to a responsible record yet.")}</p>
                <button type="button" className="btn btn-light" onClick={() => void load()}>
                    <Icon name="refresh" size={15} /> {tr("Try Again")}
                </button>
            </div>
        );
    }

    const parentName = data.parent?.name || user?.name || "Parent";
    const summaryCards: Array<{
        label: string;
        value: string;
        badge: string;
        icon: IconName;
        tone: "primary" | "teal" | "secondary" | "info";
    }> = [
        {
            label: "My Children",
            value: String(data.summary.children),
            badge: data.summary.children === 1 ? "Enrolled student" : "Enrolled students",
            icon: "student",
            tone: "primary",
        },
        {
            label: "Attendance Rate",
            value: data.summary.attendance_rate !== null ? pct(data.summary.attendance_rate) : "—",
            badge: "This month",
            icon: "calendar",
            tone: "teal",
        },
        {
            label: "Outstanding Fees",
            value: formatCurrency(data.summary.outstanding),
            badge: data.summary.outstanding > 0 ? "Balance due" : "All settled",
            icon: "receipt",
            tone: "secondary",
        },
        {
            label: "Recent Payments",
            value: String(data.summary.payments),
            badge: "Latest receipts",
            icon: "money",
            tone: "info",
        },
    ];

    return (
        <div className="dashboard parent-dashboard">
            <div className="welcome-row">
                <div>
                    <span className="finance-eyebrow">
                        <Icon name="parent" size={14} /> {tr("Parent Portal")}
                    </span>
                    <h1>{tr(`Welcome, ${parentName}`)}</h1>
                    <p>
                        {tr("Announcements for parents and the school community")}
                        {data.parent?.phone ? ` • ${data.parent.phone}` : ""}.
                    </p>
                </div>
                <div className="parent-welcome-actions">
                    <div className="welcome-chip">
                        <Icon name="calendar" size={15} /> {tr("Academic Year")} <b>{ACADEMIC_YEAR}</b>
                    </div>
                    <Link className="btn btn-primary btn-sm" to="/parent/reports">
                        <Icon name="chart" size={15} /> {tr("Open Reports")}
                    </Link>
                </div>
            </div>

            <div className="dash-row">
                {summaryCards.map((card) => (
                    <div key={card.label} className={`sale-widget bg-${card.tone}`}>
                        <span className="sale-icon">
                            <Icon name={card.icon} size={22} />
                        </span>
                        <div>
                            <p>{tr(card.label)}</p>
                            <div className="sale-value">
                                <h4>{card.value}</h4>
                                <span className="badge badge-soft-light">{tr(card.badge)}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <section className="card">
                <header className="card-header">
                    <div className="card-title-wrap">
                        <span className="title-icon bg-primary-transparent">
                            <Icon name="student" size={17} />
                        </span>
                        <div>
                            <h5 className="card-title">{tr("My Children")}</h5>
                            <span className="card-sub">
                                {data.children.length
                                    ? `${data.children.length} ${tr(data.children.length === 1 ? "Enrolled student" : "Enrolled students")}`
                                    : tr("No students are currently linked to this parent record.")}
                            </span>
                        </div>
                    </div>
                    <Link className="card-link" to="/parent/children">
                        {tr("View children")}
                    </Link>
                </header>
                <div className="card-body">
                    {data.children.length ? (
                        <div className="table-responsive">
                            <table className="dash-table">
                                <thead>
                                    <tr>
                                        <th>{tr("Student")}</th>
                                        <th>{tr("Class")}</th>
                                        <th>{tr("Attendance (This Month)")}</th>
                                        <th>{tr("Open Charges")}</th>
                                        <th>{tr("Outstanding")}</th>
                                        <th>{tr("Status")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.children.map((child) => (
                                        <tr key={child.id}>
                                            <td>
                                                <div className="userimgname">
                                                    <span className="avatar avatar-sm avatar-primary">
                                                        {child.photo ? (
                                                            <img src={child.photo} alt={child.name} />
                                                        ) : (
                                                            initialsOf(child.name)
                                                        )}
                                                    </span>
                                                    <div className="parent-child-meta">
                                                        <b>{child.name}</b>
                                                        <small>{child.admission_no || `ID #${child.id}`}</small>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>{child.class}</td>
                                            <td>
                                                {child.attendance_rate !== null ? (
                                                    <span>
                                                        <b>{pct(child.attendance_rate)}</b>{" "}
                                                        <small>
                                                            ({child.attendance_present}/{child.attendance_total})
                                                        </small>
                                                    </span>
                                                ) : (
                                                    <small>{tr("No attendance marked")}</small>
                                                )}
                                            </td>
                                            <td>{child.charges}</td>
                                            <td>
                                                <b className={child.outstanding > 0 ? "text-danger" : "text-success"}>
                                                    {formatCurrency(child.outstanding)}
                                                </b>
                                            </td>
                                            <td>
                                                <span className={statusBadgeClass(child.status)}>
                                                    {tr(child.status || "Active")}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="empty-note">{tr("No students are currently linked to this parent record.")}</p>
                    )}
                </div>
            </section>

            <div className="dash-grid halves">
                <section className="card">
                    <header className="finance-card-header">
                        <div>
                            <span className="title-icon bg-info-transparent">
                                <Icon name="award" size={16} />
                            </span>
                            <div>
                                <h5>{tr("Recent Exam Results")}</h5>
                                <p>{tr("Latest published subject marks")}</p>
                            </div>
                        </div>
                        <Link to="/parent/results">{tr("All results")}</Link>
                    </header>
                    <div className="finance-rows">
                        {data.recent_results.length ? (
                            data.recent_results.map((result) => (
                                <div key={result.id}>
                                    <div>
                                        <b>{result.subject || tr("Subject")}</b>
                                        <small>
                                            {result.student || tr("Student")}
                                            {result.exam ? ` • ${result.exam}` : ""}
                                        </small>
                                    </div>
                                    <div className="parent-result-score">
                                        <strong>
                                            {result.marks}/{result.max_marks} ({pct(result.percentage)})
                                        </strong>
                                        <span
                                            className={`badge badge-xs ${
                                                result.passed ? "badge-soft-success" : "badge-soft-danger"
                                            }`}
                                        >
                                            {result.grade || tr(result.passed ? "Pass" : "Fail")}
                                        </span>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="empty-note">{tr("No exam results recorded yet.")}</p>
                        )}
                    </div>
                </section>

                <section className="card">
                    <header className="finance-card-header">
                        <div>
                            <span className="title-icon bg-success-transparent">
                                <Icon name="money" size={16} />
                            </span>
                            <div>
                                <h5>{tr("Recent Payments")}</h5>
                                <p>{tr("Latest fee receipts for your children")}</p>
                            </div>
                        </div>
                        <Link to="/parent/fees">{tr("All fees")}</Link>
                    </header>
                    <div className="finance-rows">
                        {data.recent_payments.length ? (
                            data.recent_payments.map((payment) => (
                                <div key={payment.id}>
                                    <div>
                                        <b>
                                            {payment.fee} ({payment.id})
                                        </b>
                                        <small>
                                            {payment.student || tr("Student")}
                                            {payment.date ? ` • ${formatDate(payment.date)}` : ""}
                                        </small>
                                    </div>
                                    <strong>{formatCurrency(payment.amount)}</strong>
                                </div>
                            ))
                        ) : (
                            <p className="empty-note">{tr("No fee payments recorded yet.")}</p>
                        )}
                    </div>
                </section>
            </div>

            <section className="card">
                <header className="finance-card-header">
                    <div>
                        <span className="title-icon bg-warning-transparent">
                            <Icon name="bell" size={16} />
                        </span>
                        <div>
                            <h5>{tr("School Notices")}</h5>
                            <p>{tr("Announcements for parents and the school community")}</p>
                        </div>
                    </div>
                    <Link to="/parent/notices">{tr("All notices")}</Link>
                </header>
                <div className="card-body">
                    {data.notices.length ? (
                        <div className="parent-notices">
                            {data.notices.map((notice) => (
                                <article key={notice.id} className="parent-notice-item">
                                    <header>
                                        <h6>{notice.title}</h6>
                                        {notice.date && <small>{formatDate(notice.date)}</small>}
                                    </header>
                                    {notice.body && <p>{notice.body}</p>}
                                </article>
                            ))}
                        </div>
                    ) : (
                        <p className="empty-note">{tr("No active school notices at the moment.")}</p>
                    )}
                </div>
            </section>
        </div>
    );
}
