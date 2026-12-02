import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import SearchSelect from "../../components/SearchSelect";
import { pct } from "../../lib/analytics";
import { useT } from "../../lib/i18n";
import { formatDate } from "../../lib/schoolData";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import {
    buildChildChoices,
    buildExamChoices,
    ParentPortalGate,
    ParentResultsPayload,
    printParentReportCard,
    useParentPortalQuery,
} from "./shared";

export default function ParentResults() {
    const [searchParams] = useSearchParams();
    const [studentId, setStudentId] = useState(() => searchParams.get("student") || "");
    const [examId, setExamId] = useState("");

    const { data, loading, error, reload } = useParentPortalQuery<ParentResultsPayload>(
        "/school/parent/results",
        { student_id: studentId, exam_id: examId },
    );
    const { tr } = useT();

    const childChoices = useMemo(() => buildChildChoices(data?.children || []), [data?.children]);
    const examChoices = useMemo(() => buildExamChoices(data?.exams || []), [data?.exams]);

    if (loading || error || !data) {
        return <ParentPortalGate loading={loading} error={error} onRetry={() => void reload()} label="Loading exam results…" />;
    }

    const handleExport = (format: ExportFormat) => {
        const headers = ["Student", "Exam", "Term", "Subject", "Marks", "Max", "Percentage", "Grade", "Result"];
        const rows = data.results.map((row) => [
            row.student || "—",
            row.exam || "—",
            row.term || "—",
            row.subject || "—",
            row.marks,
            row.max_marks,
            pct(row.percentage),
            row.grade || "—",
            row.passed ? "Pass" : "Fail",
        ]);
        const selectedChild = data.children.find((child) => child.id === studentId)?.name || "All Children";
        void exportSheet(format, "Exam Results Report", { headers, rows }, selectedChild);
    };

    return (
        <div className="dashboard parent-portal-page">
            <PageHead
                title="Exam Results & Report Cards"
                description="View subject marks, grades and published term report cards"
                onExport={handleExport}
                onRefresh={() => void reload()}
            />

            {data.report_cards.length > 0 && (
                <section className="card">
                    <header className="card-header">
                        <div className="card-title-wrap">
                            <span className="title-icon bg-primary-transparent">
                                <Icon name="award" size={17} />
                            </span>
                            <div>
                                <h5 className="card-title">{tr("Published Report Cards")}</h5>
                                <span className="card-sub">{tr("Official term summaries ready to print")}</span>
                            </div>
                        </div>
                    </header>
                    <div className="card-body">
                        <div className="parent-children-grid">
                            {data.report_cards.map((card) => (
                                <article key={card.id} className="parent-report-card-tile">
                                    <header>
                                        <div>
                                            <b>{card.student || tr("Student")}</b>
                                            <small>
                                                {[card.class, card.term, card.academic_year].filter(Boolean).join(" • ")}
                                            </small>
                                        </div>
                                        <span className="badge badge-soft-success">
                                            {card.overall_grade || pct(card.average_percent)}
                                        </span>
                                    </header>
                                    <div className="parent-report-card-metrics">
                                        <span>
                                            {tr("Total")}: <b>{card.total_marks}/{card.total_max}</b>
                                        </span>
                                        <span>
                                            {tr("Average Score")}: <b>{pct(card.average_percent)}</b>
                                        </span>
                                        <span>
                                            GPA: <b>{Number(card.gpa || 0).toFixed(2)}</b>
                                        </span>
                                        <span>
                                            {card.rank_in_class
                                                ? `${card.rank_in_class}${card.total_students ? `/${card.total_students}` : ""}`
                                                : "—"}
                                        </span>
                                    </div>
                                    <footer>
                                        <small>
                                            {card.published_at ? formatDate(card.published_at) : tr("Published")}
                                        </small>
                                        <button
                                            type="button"
                                            className="btn btn-primary btn-sm"
                                            onClick={() => printParentReportCard(card, data.results)}
                                        >
                                            <Icon name="printer" size={14} /> {tr("Print Report Card")}
                                        </button>
                                    </footer>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>
            )}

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
                    <div className="parent-filter-field">
                        <span>{tr("Exam")}</span>
                        <SearchSelect
                            value={examId}
                            onChange={setExamId}
                            choices={examChoices}
                            placeholder="All Exams"
                        />
                    </div>
                    {(studentId || examId) && (
                        <button
                            type="button"
                            className="btn btn-light btn-sm"
                            onClick={() => {
                                setStudentId("");
                                setExamId("");
                            }}
                        >
                            {tr("Clear Filters")}
                        </button>
                    )}
                </div>

                <div className="card-body">
                    {data.results.length ? (
                        <div className="table-responsive">
                            <table className="dash-table">
                                <thead>
                                    <tr>
                                        <th>{tr("Student")}</th>
                                        <th>{tr("Exam")}</th>
                                        <th>{tr("Term")}</th>
                                        <th>{tr("Subject")}</th>
                                        <th>{tr("Marks")}</th>
                                        <th>{tr("Percentage")}</th>
                                        <th>{tr("Grade")}</th>
                                        <th>{tr("Result")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.results.map((row) => (
                                        <tr key={row.id}>
                                            <td><b>{row.student || "—"}</b></td>
                                            <td>{row.exam || "—"}</td>
                                            <td>{row.term || "—"}</td>
                                            <td>{row.subject || "—"}</td>
                                            <td>
                                                {row.marks} / {row.max_marks}
                                            </td>
                                            <td>{pct(row.percentage)}</td>
                                            <td>{row.grade || "—"}</td>
                                            <td>
                                                <span
                                                    className={`badge badge-xs ${
                                                        row.passed ? "badge-soft-success" : "badge-soft-danger"
                                                    }`}
                                                >
                                                    {tr(row.passed ? "Pass" : "Fail")}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="empty-note">{tr("No exam results recorded for the selected filters yet.")}</p>
                    )}
                </div>
            </section>
        </div>
    );
}
