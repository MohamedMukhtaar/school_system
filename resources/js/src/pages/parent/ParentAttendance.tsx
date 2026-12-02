import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import DatePicker from "../../components/DatePicker";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import SearchSelect from "../../components/SearchSelect";
import { pct } from "../../lib/analytics";
import { useT } from "../../lib/i18n";
import { formatDate } from "../../lib/schoolData";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import {
    ATTENDANCE_STATUS_CHOICES,
    buildChildChoices,
    ParentAttendancePayload,
    ParentPortalGate,
    statusBadgeClass,
    titleCase,
    useParentPortalQuery,
} from "./shared";

export default function ParentAttendance() {
    const [searchParams] = useSearchParams();
    const [studentId, setStudentId] = useState(() => searchParams.get("student") || "");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [status, setStatus] = useState("");

    const { data, loading, error, reload } = useParentPortalQuery<ParentAttendancePayload>(
        "/school/parent/attendance",
        { student_id: studentId, from_date: fromDate, to_date: toDate, status },
    );
    const { tr } = useT();

    const childChoices = useMemo(() => buildChildChoices(data?.children || []), [data?.children]);

    if (loading || error || !data) {
        return <ParentPortalGate loading={loading} error={error} onRetry={() => void reload()} label="Loading attendance…" />;
    }

    const handleExport = (format: ExportFormat) => {
        const headers = ["Date", "Student", "Class", "Subject", "Status", "Remarks"];
        const rows = data.records.map((row) => [
            row.date ? formatDate(row.date) : "—",
            row.student || "—",
            row.class || "—",
            row.subject || "General",
            titleCase(row.status),
            row.remarks || "",
        ]);
        const selectedChild = data.children.find((child) => child.id === studentId)?.name || "All Children";
        const range = fromDate || toDate ? ` · ${fromDate || "…"} to ${toDate || "…"}` : "";
        void exportSheet(format, "Parent Attendance Report", { headers, rows }, `${selectedChild}${range}`);
    };

    const hasFilters = Boolean(studentId || fromDate || toDate || status);

    return (
        <div className="dashboard parent-portal-page">
            <PageHead
                title="Attendance"
                description="Daily attendance records for your children"
                onExport={handleExport}
                onRefresh={() => void reload()}
            />

            <div className="dash-row">
                <div className="sale-widget bg-teal">
                    <span className="sale-icon"><Icon name="calendar" size={22} /></span>
                    <div>
                        <p>{tr("Attendance Rate")}</p>
                        <div className="sale-value">
                            <h4>{data.summary.rate !== null ? pct(data.summary.rate) : "—"}</h4>
                            <span className="badge badge-soft-light">{data.summary.total}</span>
                        </div>
                    </div>
                </div>
                <div className="sale-widget bg-primary">
                    <span className="sale-icon"><Icon name="check" size={22} /></span>
                    <div>
                        <p>{tr("Present")}</p>
                        <div className="sale-value">
                            <h4>{data.summary.present}</h4>
                            <span className="badge badge-soft-light">{tr("On time")}</span>
                        </div>
                    </div>
                </div>
                <div className="sale-widget bg-secondary">
                    <span className="sale-icon"><Icon name="clock" size={22} /></span>
                    <div>
                        <p>{tr("Late / Excused")}</p>
                        <div className="sale-value">
                            <h4>{data.summary.late + data.summary.excused}</h4>
                            <span className="badge badge-soft-light">{data.summary.late} {tr("Late")}</span>
                        </div>
                    </div>
                </div>
                <div className="sale-widget bg-info">
                    <span className="sale-icon"><Icon name="alert" size={22} /></span>
                    <div>
                        <p>{tr("Absent")}</p>
                        <div className="sale-value">
                            <h4>{data.summary.absent}</h4>
                            <span className="badge badge-soft-light">{tr("Recorded absences")}</span>
                        </div>
                    </div>
                </div>
            </div>

            <section className="card">
                <div className="parent-filter-bar">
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
                    <div className="parent-filter-field">
                        <span>{tr("Status")}</span>
                        <SearchSelect
                            value={status}
                            onChange={setStatus}
                            choices={ATTENDANCE_STATUS_CHOICES}
                            placeholder="All Statuses"
                        />
                    </div>
                    {hasFilters && (
                        <button
                            type="button"
                            className="btn btn-light btn-sm"
                            onClick={() => {
                                setStudentId("");
                                setFromDate("");
                                setToDate("");
                                setStatus("");
                            }}
                        >
                            {tr("Clear Filters")}
                        </button>
                    )}
                </div>

                <div className="card-body">
                    {data.records.length ? (
                        <div className="table-responsive">
                            <table className="dash-table">
                                <thead>
                                    <tr>
                                        <th>{tr("Date")}</th>
                                        <th>{tr("Student")}</th>
                                        <th>{tr("Class")}</th>
                                        <th>{tr("Subject")}</th>
                                        <th>{tr("Status")}</th>
                                        <th>{tr("Remarks")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.records.map((row) => (
                                        <tr key={row.id}>
                                            <td>{row.date ? formatDate(row.date) : "—"}</td>
                                            <td><b>{row.student || "—"}</b></td>
                                            <td>{row.class || "—"}</td>
                                            <td>{row.subject || tr("Daily Roll")}</td>
                                            <td>
                                                <span className={statusBadgeClass(row.status)}>
                                                    {tr(titleCase(row.status))}
                                                </span>
                                            </td>
                                            <td>{row.remarks || "—"}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="empty-note">{tr("No attendance records match the selected filters.")}</p>
                    )}
                </div>
            </section>
        </div>
    );
}
