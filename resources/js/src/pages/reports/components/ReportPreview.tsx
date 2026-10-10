import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../../components/Icon";
import { sheetFromColumns } from "../../../components/DataTable";
import { exportSheet, fileStamp, exportPdf, printSheet } from "../../../lib/spreadsheet";
import { ACADEMIC_YEAR } from "../../../lib/schoolData";
import { useOptionalOrganization } from "../../../contexts/OrganizationContext";
import { FilterKey, Ctx, ReportDef } from "../types";
import { initialsOf } from "../shared";
import { EMPTY_FILTERS, DATE_KEYS, FILTER_LABELS } from "../filters";

/** Report Preview modal: printable document view of a report with PDF / Print / Excel. */
export default function ReportPreview({
    report,
    picked,
    ctx,
    onClose,
}: {
    report: ReportDef;
    picked: Record<string, string>;
    ctx: Ctx;
    onClose: () => void;
}) {
    const [full, setFull] = useState(false);
    const filters = { ...EMPTY_FILTERS, ...picked } as Record<FilterKey, string>;
    const built = useMemo(() => report.build(ctx, filters), [report, picked]); // eslint-disable-line react-hooks/exhaustive-deps
    const sheet = useMemo(() => sheetFromColumns(built.columns, built.rows), [built]);
    // same columns as the export; numbers are right-aligned like a printed statement
    const shownColumns = built.columns.filter(c => c.exportable !== false);
    const numeric = shownColumns.map(
        (_, j) => sheet.rows.length > 0 && sheet.rows.every(r => typeof r[j] === "number"),
    );
    const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-US");
    const dateText =
        filters.from || filters.to
            ? filters.from && filters.to
                ? `${fmtDate(filters.from)} - ${fmtDate(filters.to)}`
                : filters.to
                  ? `As of ${fmtDate(filters.to)}`
                  : `From ${fmtDate(filters.from)}`
            : "";
    const filterText =
        [
            dateText,
            ...report.filters
                .filter(k => !DATE_KEYS.includes(k))
                .map(key => {
                    const value = filters[key];
                    if (key === "student")
                        return value ? ctx.students.find(s => s.id === value)?.name || value : "All Students";
                    if (key === "scope" || key === "rank" || key === "limit")
                        return key === "limit"
                            ? `${filters.rank === "Bottom" ? "Last" : "Top"} ${value || "10"}`
                            : key === "scope"
                              ? filters.class
                                  ? ""
                                  : value || "Whole school"
                              : "";
                    if (key === "employee")
                        return value ? ctx.employees.find(e => e.id === value)?.name || value : "All Employees";
                    if (key === "charge")
                        return value
                            ? String(ctx.expenseCharges.find(c => c.id === value)?.name || value)
                            : "All Charges";
                    if (key === "account")
                        return value || (report.slug === "account-statement" ? ctx.defaultAccount : "All Accounts");
                    if (key === "exam") return ctx.exams.find(e => e.id === value)?.name || ctx.exams[0]?.name || "";
                    return value
                        ? key === "class"
                            ? ctx.className(value)
                            : value
                        : `All ${({ class: "Classes", status: "Statuses" } as Record<string, string>)[key] || FILTER_LABELS[key] + "s"}`;
                }),
        ]
            .filter(Boolean)
            .join(" · ") || "All records";
    const profile = useOptionalOrganization()?.organization;
    const org = { name: profile?.name, lightLogo: { src: profile?.logo_url } };
    const school = org.name || "School";
    const kpis = built.kpis.filter(k => typeof k.value === "string" || typeof k.value === "number");
    const note = `${filterText} — ${built.rows.length} rows`;
    const printed = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    useEffect(() => {
        const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        document.addEventListener("keydown", esc);
        document.body.classList.add("modal-open");
        return () => {
            document.removeEventListener("keydown", esc);
            document.body.classList.remove("modal-open");
        };
    }, [onClose]);
    return createPortal(
        <div className="modal-layer rp-layer" role="dialog" aria-modal="true" aria-label={`${report.title} preview`}>
            <button className="modal-backdrop" onClick={onClose} aria-label="Close preview" />
            <div className={`rp-modal ${full ? "is-full" : ""}`}>
                <header className="rp-head">
                    <h2>Report Preview</h2>
                    <div>
                        <button type="button" className="rp-full" onClick={() => setFull(!full)}>
                            <Icon name={full ? "close" : "sort"} size={14} /> {full ? "Exit Full" : "Full"}
                        </button>
                        <button type="button" className="rp-close" onClick={onClose} aria-label="Close">
                            <Icon name="close" size={18} />
                        </button>
                    </div>
                </header>
                <div className="rp-body">
                    <div className="rp-actions">
                        <button
                            type="button"
                            className="rp-btn"
                            onClick={() => exportPdf(fileStamp(report.title), report.title, sheet, note)}
                        >
                            <Icon name="file" size={16} /> Export PDF
                        </button>
                        <button
                            type="button"
                            className="rp-btn primary"
                            onClick={() =>
                                printSheet(
                                    report.title,
                                    sheet,
                                    note,
                                    kpis.map(k => ({ label: k.label, value: k.value as string })),
                                )
                            }
                        >
                            <Icon name="printer" size={16} /> Print
                        </button>
                        <button
                            type="button"
                            className="rp-btn"
                            onClick={() => exportSheet("xlsx", report.title, sheet)}
                        >
                            <Icon name="download" size={16} /> Export Excel
                        </button>
                    </div>
                    <article className="rp-doc">
                        <div className="rp-doc-top">
                            <div className="rp-brand">
                                {org.lightLogo?.src ? (
                                    <img src={org.lightLogo.src} alt="" />
                                ) : (
                                    <span>{initialsOf(school)}</span>
                                )}
                                <div>
                                    <b>{school}</b>
                                    <small>
                                        {report.title} · {filterText}
                                    </small>
                                </div>
                            </div>
                            <div className="rp-meta">
                                Print Date: {printed}
                                <br />
                                Academic Year: {ACADEMIC_YEAR}
                            </div>
                        </div>
                        <div className="rp-doc-body">
                            <h3>{report.title}</h3>
                            <p className="rp-sub">{filterText}</p>
                            {kpis.length > 0 && (
                                <div className="rp-kpis">
                                    {kpis.map(k => (
                                        <div key={k.label}>
                                            <small>{k.label}</small>
                                            <b>{k.value}</b>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div className="rp-table">
                                <table>
                                    <thead>
                                        <tr>
                                            {shownColumns.map((c, j) => (
                                                <th key={c.key} className={numeric[j] ? "num" : ""}>
                                                    {c.header}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {built.rows.map((row, i) => (
                                            <tr key={row.id}>
                                                {shownColumns.map((c, j) => {
                                                    const raw = sheet.rows[i]?.[j];
                                                    return (
                                                        <td key={c.key} className={numeric[j] ? "num" : ""}>
                                                            {c.render
                                                                ? c.render(row, i)
                                                                : raw === "" || raw === null || raw === undefined
                                                                  ? "—"
                                                                  : String(raw)}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                        {!built.rows.length && (
                                            <tr>
                                                <td colSpan={shownColumns.length} className="rp-empty">
                                                    No records for these filters.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <p className="rp-count">
                                {built.rows.length} record{built.rows.length === 1 ? "" : "s"}
                            </p>
                        </div>
                    </article>
                </div>
            </div>
        </div>,
        document.body,
    );
}
