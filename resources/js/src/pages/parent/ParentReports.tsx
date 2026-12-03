import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import DatePicker from "../../components/DatePicker";
import Icon, { IconName } from "../../components/Icon";
import PageHead from "../../components/PageHead";
import SearchSelect from "../../components/SearchSelect";
import { pct } from "../../lib/analytics";
import { useT } from "../../lib/i18n";
import { formatDate } from "../../lib/schoolData";
import { ExportFormat, exportSheet, printHeader, printHtml, printTableHtml } from "../../lib/spreadsheet";
import {
    buildChildChoices,
    buildExamChoices,
    formatMoney,
    ParentAttendancePayload,
    ParentFeesPayload,
    ParentPortalGate,
    ParentResultsPayload,
    printParentReportCard,
    statusBadgeClass,
    titleCase,
    useParentPortalQuery,
} from "./shared";

type ReportKind = "academic" | "fees" | "attendance";

const REPORT_TYPES: Array<{ id: ReportKind; label: string; subtitle: string; icon: IconName }> = [
    { id: "academic", label: "Academic & Exam Report", subtitle: "Marks, grades, averages and report cards", icon: "award" },
    { id: "fees", label: "Fee Statement Report", subtitle: "Charges, discounts, receipts and balance", icon: "receipt" },
    { id: "attendance", label: "Attendance Report", subtitle: "Presence, late and absence summary", icon: "calendar" },
];

export default function ParentReports() {
    const [searchParams] = useSearchParams();
    const [kind, setKind] = useState<ReportKind>("academic");
    const [studentId, setStudentId] = useState(() => searchParams.get("student") || "");
    const [examId, setExamId] = useState("");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const { tr } = useT();

    const resultsQuery = useParentPortalQuery<ParentResultsPayload>("/school/parent/results", {
        student_id: studentId,
        exam_id: examId,
    });
    const feesQuery = useParentPortalQuery<ParentFeesPayload>("/school/parent/fees", {
        student_id: studentId,
        from_date: fromDate,
        to_date: toDate,
    });
    const attendanceQuery = useParentPortalQuery<ParentAttendancePayload>("/school/parent/attendance", {
        student_id: studentId,
        from_date: fromDate,
        to_date: toDate,
    });

    const activeQuery = kind === "academic" ? resultsQuery : kind === "fees" ? feesQuery : attendanceQuery;
    const childOptions = resultsQuery.data?.children || feesQuery.data?.children || attendanceQuery.data?.children || [];
    const childChoices = useMemo(() => buildChildChoices(childOptions), [childOptions]);
    const examChoices = useMemo(() => buildExamChoices(resultsQuery.data?.exams || []), [resultsQuery.data?.exams]);
    const selectedChildName = childOptions.find((c) => c.id === studentId)?.name || "All Children";
    const dateRangeNote = fromDate || toDate ? ` · ${fromDate || "…"} to ${toDate || "…"}` : "";

    const academicSummary = useMemo(() => {
        const rows = resultsQuery.data?.results || [];
        const avg = rows.length ? rows.reduce((sum, r) => sum + Number(r.percentage || 0), 0) / rows.length : null;
        const passed = rows.filter((r) => r.passed).length;
        return { count: rows.length, avg, passed };
    }, [resultsQuery.data]);

    const currentSheet = useMemo(() => {
        if (kind === "academic") {
            const rows = (resultsQuery.data?.results || []).map((row) => [
                row.student || "—",
                row.exam || "—",
                row.term || "—",
                row.subject || "—",
                `${row.marks} / ${row.max_marks}`,
                pct(row.percentage),
                row.grade || "—",
                row.passed ? "Pass" : "Fail",
            ]);
            return {
                title: "Parent Academic Report",
                subtitle: `${selectedChildName}${examId ? "" : " · All Exams"}`,
                headers: ["Student", "Exam", "Term", "Subject", "Marks", "Percentage", "Grade", "Status"],
                rows,
            };
        }
        if (kind === "fees") {
            const rows = (feesQuery.data?.charges || []).map((charge) => [
                charge.charge_no,
                charge.student || "—",
                charge.fee,
                charge.issue_date ? formatDate(charge.issue_date) : "—",
                formatMoney(charge.total_amount),
                formatMoney(charge.paid_amount),
                formatMoney(charge.balance),
                titleCase(charge.status),
            ]);
            return {
                title: "Parent Fee Statement Report",
                subtitle: `${selectedChildName}${dateRangeNote}`,
                headers: ["Charge No", "Student", "Fee", "Issue Date", "Total", "Paid", "Balance", "Status"],
                rows,
            };
        }
        const rows = (attendanceQuery.data?.records || []).map((row) => [
            row.date ? formatDate(row.date) : "—",
            row.student || "—",
            row.class || "—",
            row.subject || "Daily Roll",
            titleCase(row.status),
            row.remarks || "",
        ]);
        return {
            title: "Parent Attendance Report",
            subtitle: `${selectedChildName}${dateRangeNote}`,
            headers: ["Date", "Student", "Class", "Subject", "Status", "Remarks"],
            rows,
        };
    }, [kind, resultsQuery.data, feesQuery.data, attendanceQuery.data, selectedChildName, examId, dateRangeNote]);

    const handleExport = (format: ExportFormat) => {
        if (format === "print" && kind === "fees" && feesQuery.data) {
            const summary = feesQuery.data.summary;
            const body = `${printHeader(currentSheet.title, currentSheet.subtitle)}
                <div class="kpis">
                    <div><small>Total Charged</small><b>${formatMoney(summary.charged)}</b></div>
                    <div><small>Discounts</small><b>${formatMoney(summary.discounts)}</b></div>
                    <div><small>Total Paid</small><b>${formatMoney(summary.paid)}</b></div>
                    <div><small>Outstanding</small><b>${formatMoney(summary.outstanding)}</b></div>
                </div>
                ${printTableHtml({ headers: currentSheet.headers, rows: currentSheet.rows })}`;
            void printHtml(currentSheet.title, body, true);
            return;
        }
        void exportSheet(
            format,
            currentSheet.title,
            { headers: currentSheet.headers, rows: currentSheet.rows },
            currentSheet.subtitle,
        );
    };

    if (activeQuery.loading || activeQuery.error || !activeQuery.data) {
        return (
            <ParentPortalGate
                loading={activeQuery.loading}
                error={activeQuery.error}
                onRetry={() => void activeQuery.reload()}
                label="Preparing parent report…"
            />
        );
    }

    return (
        <div className="dashboard parent-portal-page">
            <PageHead
                title="Parent Reports"
                description="Generate, preview, print and download PDF or Excel reports for your children"
                onExport={handleExport}
                onRefresh={() => void activeQuery.reload()}
            />

            <div className="parent-report-type-grid">
                {REPORT_TYPES.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={`parent-report-type-card ${kind === item.id ? "active" : ""}`}
                        onClick={() => setKind(item.id)}
                    >
                        <span className="title-icon bg-primary-transparent">
                            <Icon name={item.icon} size={18} />
                        </span>
                        <div>
                            <b>{tr(item.label)}</b>
                            <small>{tr(item.subtitle)}</small>
                        </div>
                    </button>
                ))}
            </div>

            <section className="card">
                <div className="parent-filter-bar parent-filter-between">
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
                        {kind === "academic" ? (
                            <div className="parent-filter-field">
                                <span>{tr("Exam")}</span>
                                <SearchSelect
                                    value={examId}
                                    onChange={setExamId}
                                    choices={examChoices}
                                    placeholder="All Exams"
                                />
                            </div>
                        ) : (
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
                        )}
                    </div>

                    <div className="parent-export-buttons">
                        <button type="button" className="btn btn-light btn-sm" onClick={() => handleExport("pdf")}>
                            <Icon name="download" size={14} /> {tr("Download PDF")}
                        </button>
                        <button type="button" className="btn btn-light btn-sm" onClick={() => handleExport("xlsx")}>
                            <Icon name="file" size={14} /> {tr("Download Excel")}
                        </button>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleExport("print")}>
                            <Icon name="printer" size={14} /> {tr("Print Report")}
                        </button>
                    </div>
                </div>

                <div className="card-body">
                    {kind === "academic" && (
                        <>
                            <div className="parent-summary-strip">
                                <div><small>{tr("Exam Entries")}</small><b>{academicSummary.count}</b></div>
                                <div><small>{tr("Average Score")}</small><b>{academicSummary.avg !== null ? pct(academicSummary.avg) : "—"}</b></div>
                                <div><small>{tr("Passed Subjects")}</small><b>{academicSummary.passed}</b></div>
                                <div><small>{tr("Report Cards")}</small><b>{resultsQuery.data?.report_cards.length || 0}</b></div>
                            </div>
                            {Boolean(resultsQuery.data?.report_cards.length) && (
                                <div className="parent-report-card-actions">
                                    {resultsQuery.data!.report_cards.map((card) => (
                                        <button
                                            key={card.id}
                                            type="button"
                                            className="btn btn-light btn-sm"
                                            onClick={() => printParentReportCard(card, resultsQuery.data!.results)}
                                        >
                                            <Icon name="printer" size={14} /> {tr("Print Report Card")}: {card.student}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </>
                    )}

                    {kind === "fees" && feesQuery.data && (
                        <div className="parent-summary-strip">
                            <div><small>{tr("Total Charged")}</small><b>{formatMoney(feesQuery.data.summary.charged)}</b></div>
                            <div><small>{tr("Discounts")}</small><b>{formatMoney(feesQuery.data.summary.discounts)}</b></div>
                            <div><small>{tr("Total Paid")}</small><b className="text-success">{formatMoney(feesQuery.data.summary.paid)}</b></div>
                            <div>
                                <small>{tr("Outstanding")}</small>
                                <b className={feesQuery.data.summary.outstanding > 0 ? "text-danger" : "text-success"}>
                                    {formatMoney(feesQuery.data.summary.outstanding)}
                                </b>
                            </div>
                        </div>
                    )}

                    {kind === "attendance" && attendanceQuery.data && (
                        <div className="parent-summary-strip">
                            <div><small>{tr("Attendance Rate")}</small><b>{attendanceQuery.data.summary.rate !== null ? pct(attendanceQuery.data.summary.rate) : "—"}</b></div>
                            <div><small>{tr("Present")}</small><b className="text-success">{attendanceQuery.data.summary.present}</b></div>
                            <div><small>{tr("Late / Excused")}</small><b>{attendanceQuery.data.summary.late + attendanceQuery.data.summary.excused}</b></div>
                            <div><small>{tr("Absent")}</small><b className="text-danger">{attendanceQuery.data.summary.absent}</b></div>
                        </div>
                    )}

                    {currentSheet.rows.length ? (
                        <div className="table-responsive">
                            <table className="dash-table">
                                <thead>
                                    <tr>
                                        {currentSheet.headers.map((header) => (
                                            <th key={header}>{tr(header)}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {currentSheet.rows.map((row, index) => (
                                        <tr key={index}>
                                            {row.map((cell, cellIndex) => (
                                                <td key={cellIndex}>
                                                    {cellIndex === row.length - 1 ? (
                                                        <span className={statusBadgeClass(String(cell))}>{tr(String(cell))}</span>
                                                    ) : (
                                                        String(cell)
                                                    )}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="empty-note">{tr("No records found for this report with the selected filters.")}</p>
                    )}
                </div>
            </section>
        </div>
    );
}
