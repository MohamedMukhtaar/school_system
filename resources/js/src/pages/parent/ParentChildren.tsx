import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import { pct } from "../../lib/analytics";
import { useT } from "../../lib/i18n";
import { formatDate } from "../../lib/schoolData";
import {
    formatMoney,
    initialsOf,
    ParentChildDetail,
    ParentInfo,
    ParentPortalGate,
    statusBadgeClass,
    titleCase,
    useParentPortalQuery,
} from "./shared";

type ChildrenPayload = {
    parent: ParentInfo;
    children: ParentChildDetail[];
};

export default function ParentChildren() {
    const { data, loading, error, reload } = useParentPortalQuery<ChildrenPayload>("/school/parent/children");
    const { tr } = useT();

    if (loading || error || !data) {
        return <ParentPortalGate loading={loading} error={error} onRetry={() => void reload()} label="Loading children…" />;
    }

    return (
        <div className="dashboard parent-portal-page">
            <PageHead
                title="My Children"
                description={data.parent.name}
                onRefresh={() => void reload()}
            />

            {data.children.length ? (
                <div className="parent-children-grid">
                    {data.children.map((child) => (
                        <article key={child.id} className="card parent-child-card">
                            <header className="parent-child-card-head">
                                <div className="userimgname">
                                    <span className="avatar avatar-lg avatar-primary">
                                        {child.photo ? <img src={child.photo} alt={child.name} /> : initialsOf(child.name)}
                                    </span>
                                    <div>
                                        <h5>{child.name}</h5>
                                        <p>
                                            {child.admission_no || `ID #${child.id}`} • {child.class}
                                        </p>
                                    </div>
                                </div>
                                <span className={statusBadgeClass(child.status)}>{tr(titleCase(child.status))}</span>
                            </header>

                            <div className="parent-child-facts">
                                <div>
                                    <small>{tr("Level / Shift")}</small>
                                    <b>
                                        {child.level || "—"}
                                        {child.shift ? ` • ${child.shift}` : ""}
                                    </b>
                                </div>
                                <div>
                                    <small>{tr("Academic Year")}</small>
                                    <b>{child.academic_year || "—"}</b>
                                </div>
                                <div>
                                    <small>{tr("Gender / Roll No")}</small>
                                    <b>
                                        {tr(titleCase(child.gender))}
                                        {child.roll_no ? ` • #${child.roll_no}` : ""}
                                    </b>
                                </div>
                                <div>
                                    <small>{tr("Admission Date")}</small>
                                    <b>{child.admission_date ? formatDate(child.admission_date) : "—"}</b>
                                </div>
                                <div>
                                    <small>{tr("Attendance")}</small>
                                    <b>
                                        {child.attendance_rate !== null
                                            ? `${pct(child.attendance_rate)} (${child.attendance_present}/${child.attendance_total})`
                                            : tr("No records")}
                                    </b>
                                </div>
                                <div>
                                    <small>{tr("Outstanding Fees")}</small>
                                    <b className={child.outstanding > 0 ? "text-danger" : "text-success"}>
                                        {formatMoney(child.outstanding)}
                                    </b>
                                </div>
                            </div>

                            <footer className="parent-child-actions">
                                <Link className="btn btn-light btn-sm" to={`/parent/attendance?student=${child.id}`}>
                                    <Icon name="check" size={14} /> {tr("Attendance")}
                                </Link>
                                <Link className="btn btn-light btn-sm" to={`/parent/results?student=${child.id}`}>
                                    <Icon name="award" size={14} /> {tr("Exam Results")}
                                </Link>
                                <Link className="btn btn-light btn-sm" to={`/parent/fees?student=${child.id}`}>
                                    <Icon name="receipt" size={14} /> {tr("Fees & Payments")}
                                </Link>
                                <Link className="btn btn-primary btn-sm" to={`/parent/reports?student=${child.id}`}>
                                    <Icon name="chart" size={14} /> {tr("Reports")}
                                </Link>
                            </footer>
                        </article>
                    ))}
                </div>
            ) : (
                <section className="card">
                    <div className="card-body">
                        <p className="empty-note">{tr("No students are currently linked to this parent account.")}</p>
                    </div>
                </section>
            )}
        </div>
    );
}
