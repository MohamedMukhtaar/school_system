import { useCallback, useEffect, useState } from "react";
import Icon from "../../components/Icon";
import type { Choice } from "../../components/SearchSelect";
import { pct } from "../../lib/analytics";
import { useT } from "../../lib/i18n";
import { formatDate } from "../../lib/schoolData";
import { printHeader, printHtml } from "../../lib/spreadsheet";
import axiosInstance from "../../utils/axios";

export type ParentOption = {
    id: string;
    name: string;
    admission_no: string | null;
    class: string;
};

export type ParentInfo = {
    name: string;
    phone: string | null;
};

export type ParentChildDetail = {
    id: string;
    name: string;
    admission_no: string | null;
    photo: string | null;
    gender: string | null;
    dob: string | null;
    phone: string | null;
    admission_date: string | null;
    status: string;
    class: string;
    level: string | null;
    shift: string | null;
    academic_year: string | null;
    roll_no: string | number | null;
    attendance_present: number;
    attendance_absent: number;
    attendance_late: number;
    attendance_total: number;
    attendance_rate: number | null;
    total_charged: number;
    total_paid: number;
    outstanding: number;
    open_charges: number;
};

export type ParentAttendanceRecord = {
    id: string;
    date: string | null;
    student_id: string;
    student: string | null;
    admission_no: string | null;
    class: string | null;
    subject: string | null;
    status: string;
    remarks: string | null;
};

export type ParentAttendancePayload = {
    parent: ParentInfo;
    children: ParentOption[];
    summary: {
        present: number;
        absent: number;
        late: number;
        excused: number;
        total: number;
        rate: number | null;
    };
    records: ParentAttendanceRecord[];
};

export type ParentResultRow = {
    id: string;
    student_id: string;
    student: string | null;
    admission_no: string | null;
    exam_id: string;
    exam: string | null;
    term: string | null;
    academic_year: string | null;
    subject: string | null;
    marks: number;
    max_marks: number;
    percentage: number;
    grade: string | null;
    points: number;
    passed: boolean;
    remarks: string | null;
};

export type ParentReportCard = {
    id: string;
    student_id: string;
    student: string | null;
    admission_no: string | null;
    class: string | null;
    academic_year: string | null;
    term: string | null;
    total_marks: number;
    total_max: number;
    average_percent: number;
    gpa: number;
    overall_grade: string | null;
    rank_in_class: number | null;
    total_students: number | null;
    teacher_remarks: string | null;
    principal_remarks: string | null;
    published_at: string | null;
};

export type ParentResultsPayload = {
    parent: ParentInfo;
    children: ParentOption[];
    exams: Array<{ id: string; name: string }>;
    results: ParentResultRow[];
    report_cards: ParentReportCard[];
};

export type ParentChargeRow = {
    id: string;
    charge_no: string;
    student_id: string;
    student: string | null;
    admission_no: string | null;
    fee: string;
    period: string | null;
    issue_date: string | null;
    due_date: string | null;
    amount: number;
    discount: number;
    tax: number;
    fine: number;
    total_amount: number;
    paid_amount: number;
    balance: number;
    status: string;
};

export type ParentPaymentRow = {
    id: string;
    receipt_no: string;
    student_id: string;
    student: string | null;
    admission_no: string | null;
    charge_no: string | null;
    fee: string;
    amount: number;
    date: string | null;
    method: string | null;
    transaction_id: string | null;
    remarks: string | null;
};

export type ParentFeesPayload = {
    parent: ParentInfo;
    children: ParentOption[];
    summary: {
        charged: number;
        discounts: number;
        paid: number;
        outstanding: number;
        open_charges: number;
    };
    charges: ParentChargeRow[];
    payments: ParentPaymentRow[];
};

export type ParentNoticeItem = {
    id: string;
    title: string;
    audience?: string | null;
    body: string | null;
    conclusion?: string | null;
    signatory?: string | null;
    date: string | null;
};

export const formatMoney = (value: number) =>
    `$${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const initialsOf = (name: string) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("") || "ST";

export const statusBadgeClass = (status: string) => {
    const normalized = String(status || "").toLowerCase();
    if (["active", "paid", "present", "pass", "passed"].includes(normalized)) return "badge badge-soft-success";
    if (["partial", "late", "pending"].includes(normalized)) return "badge badge-soft-primary";
    if (["excused", "unpaid"].includes(normalized)) return "badge badge-soft-info";
    if (["absent", "overdue", "suspended", "inactive", "dropped", "cancelled", "fail", "failed"].includes(normalized)) {
        return "badge badge-soft-danger";
    }
    return "badge badge-soft-info";
};

export const titleCase = (value: string | null | undefined) =>
    String(value || "")
        .replace(/[_-]+/g, " ")
        .replace(/(^|\s)\S/g, (ch) => ch.toUpperCase()) || "—";

export const buildChildChoices = (children: ParentOption[]): Choice[] => [
    { value: "", label: "All Children" },
    ...children.map((child) => ({
        value: child.id,
        label: child.name,
        pick: `${child.name} (${child.class})`,
        hint: [child.admission_no, child.class].filter(Boolean).join(" "),
    })),
];

export const ATTENDANCE_STATUS_CHOICES: Choice[] = [
    { value: "", label: "All Statuses" },
    { value: "present", label: "Present" },
    { value: "absent", label: "Absent" },
    { value: "late", label: "Late" },
    { value: "excused", label: "Excused" },
];

export const buildExamChoices = (exams: Array<{ id: string; name: string }>): Choice[] => [
    { value: "", label: "All Exams" },
    ...exams.map((exam) => ({ value: exam.id, label: exam.name })),
];

const escapeHtml = (value: unknown) =>
    String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function useParentPortalQuery<T>(endpoint: string, params?: Record<string, string>) {
    const [data, setData] = useState<T | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const queryString = params
        ? new URLSearchParams(Object.entries(params).filter(([, value]) => value !== "")).toString()
        : "";

    const reload = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const url = queryString ? `${endpoint}?${queryString}` : endpoint;
            const response = await axiosInstance.get(url);
            setData(response.data?.data ?? null);
        } catch (err: any) {
            setError(err?.message || "Could not load parent portal data.");
        } finally {
            setLoading(false);
        }
    }, [endpoint, queryString]);

    useEffect(() => {
        void reload();
    }, [reload]);

    return { data, loading, error, reload };
}

export function ParentPortalGate({
    loading,
    error,
    onRetry,
    label = "Loading parent portal…",
}: {
    loading: boolean;
    error: string | null;
    onRetry: () => void;
    label?: string;
}) {
    const { tr } = useT();
    if (loading) {
        return (
            <div className="data-gate" role="status" aria-live="polite">
                <span className="data-gate-spinner" />
                <b>{tr(label)}</b>
                <small>{tr("Fetching your family's records")}</small>
            </div>
        );
    }

    return (
        <div className="panel teacher-link-warning parent-portal-warning">
            <h2>{tr("Parent portal unavailable")}</h2>
            <p>{error ? tr(error) : tr("This account is not linked to a responsible record yet.")}</p>
            <button type="button" className="btn btn-light" onClick={onRetry}>
                <Icon name="refresh" size={15} /> {tr("Try Again")}
            </button>
        </div>
    );
}

/** Printable term report card generated directly from published guardian-scoped data. */
export const printParentReportCard = (card: ParentReportCard, subjectRows: ParentResultRow[]) => {
    const filtered = subjectRows.filter(
        (row) =>
            row.student_id === card.student_id &&
            (!card.term || !row.term || row.term === card.term) &&
            (!card.academic_year || !row.academic_year || row.academic_year === card.academic_year),
    );
    const tableRows = filtered
        .map(
            (row) =>
                `<tr>
                    <td>${escapeHtml(row.subject || "—")}</td>
                    <td>${escapeHtml(row.exam || "—")}</td>
                    <td>${row.marks} / ${row.max_marks}</td>
                    <td>${pct(row.percentage)}</td>
                    <td>${escapeHtml(row.grade || "—")}</td>
                    <td>${row.passed ? "Pass" : "Fail"}</td>
                </tr>`,
        )
        .join("");

    const subtitle = [card.term, card.academic_year ? `Academic Year ${card.academic_year}` : ""].filter(Boolean).join(" · ");
    const body = `${printHeader("Student Report Card", subtitle)}
        <div class="kpis">
            <div><small>Student</small><b>${escapeHtml(card.student || "—")}</b></div>
            <div><small>Admission No</small><b>${escapeHtml(card.admission_no || "—")}</b></div>
            <div><small>Class</small><b>${escapeHtml(card.class || "—")}</b></div>
            <div><small>Published</small><b>${escapeHtml(card.published_at ? formatDate(card.published_at) : "Published")}</b></div>
        </div>
        ${
            filtered.length
                ? `<table><thead><tr><th>Subject</th><th>Exam</th><th>Marks</th><th>Percentage</th><th>Grade</th><th>Status</th></tr></thead><tbody>${tableRows}</tbody></table>`
                : "<p>Subject breakdown is not available for this report card.</p>"
        }
        <div class="kpis">
            <div><small>Total Marks</small><b>${card.total_marks} / ${card.total_max}</b></div>
            <div><small>Average</small><b>${pct(card.average_percent)}</b></div>
            <div><small>GPA</small><b>${Number(card.gpa || 0).toFixed(2)}</b></div>
            <div><small>Overall Grade</small><b>${escapeHtml(card.overall_grade || "—")}</b></div>
            <div><small>Rank</small><b>${card.rank_in_class ? `${card.rank_in_class}${card.total_students ? ` of ${card.total_students}` : ""}` : "—"}</b></div>
        </div>
        <table>
            <tr><th style="width:170px">Class Teacher Remarks</th><td>${escapeHtml(card.teacher_remarks || "—")}</td></tr>
            <tr><th>Principal Remarks</th><td>${escapeHtml(card.principal_remarks || "—")}</td></tr>
        </table>`;

    void printHtml(`${card.student || "Student"} Report Card`, body);
};
