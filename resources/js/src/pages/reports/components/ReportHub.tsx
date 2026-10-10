import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../../../components/Icon";
import { billingStart } from "../../../lib/studentAccount";
import { FilterKey, ReportDef } from "../types";
import { useReportData } from "../useReportData";
import { DATE_KEYS, FILTER_LABELS, DEFAULT_LABELS, filterOptions } from "../filters";
import { REPORTS } from "../definitions";
import ReportPreview from "./ReportPreview";
import { CATEGORY_ICONS } from "../constants";

/** Reports Control Center: one tab per module, each report is an accordion card with its filters and a Show button. */
export default function ReportHub() {
    const navigate = useNavigate();
    const ctx = useReportData();
    const options = filterOptions(ctx);
    const categories = [...new Set(REPORTS.map(r => r.category))];
    const [tab, setTab] = useState(categories[0]);
    const [open, setOpen] = useState<string>(REPORTS.find(r => r.category === categories[0])?.slug || "");
    const [values, setValues] = useState<Record<string, Record<string, string>>>({});
    const [preview, setPreview] = useState<{ report: ReportDef; filters: Record<string, string> } | null>(null);
    const items = REPORTS.filter(r => r.category === tab);
    const columns = [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)];
    const choose = (category: string) => {
        setTab(category);
        setOpen(REPORTS.find(r => r.category === category)?.slug || "");
    };
    // date fields start on the first day of two months ago and end today
    const today = new Date().toISOString().slice(0, 10);
    const startDate = (() => {
        const d = new Date();
        d.setDate(1);
        d.setMonth(d.getMonth() - 2);
        return d.toISOString().slice(0, 10);
    })();
    // a student statement starts at the beginning of the billing term so every charge is listed
    const valuesFor = (report: ReportDef): Record<string, string> => ({
        ...(report.filters.includes("from")
            ? { from: report.slug === "student-statement" ? billingStart() : startDate }
            : {}),
        ...(report.filters.includes("to") ? { to: today } : {}),
        ...values[report.slug],
    });
    const pickers = (report: ReportDef) => report.filters.filter(k => !DATE_KEYS.includes(k));
    const hint = (report: ReportDef) => {
        const dates = report.filters.includes("from")
            ? "Between two dates"
            : report.filters.includes("to")
              ? "As of date"
              : "";
        const picks = pickers(report).map(k => FILTER_LABELS[k]);
        return (
            [dates, ...picks].filter(Boolean).join(" + ") +
            (picks.length ? " + Show / All" : dates ? "" : "Single action report")
        );
    };
    const show = (report: ReportDef, all = false) => {
        const current = valuesFor(report);
        if (current.from && current.to && current.from > current.to) return;
        const picked = Object.fromEntries(
            Object.entries(current).filter(([k, v]) => v && (!all || DATE_KEYS.includes(k as FilterKey))),
        );
        setPreview({ report, filters: picked });
    };
    const card = (report: ReportDef) => {
        const isOpen = open === report.slug;
        const current = valuesFor(report);
        const set = (key: string, value: string) =>
            setValues(all => ({ ...all, [report.slug]: { ...current, [key]: value } }));
        const badRange = !!(current.from && current.to && current.from > current.to);
        return (
            <section key={report.slug} className={`rc-card ${isOpen ? "is-open" : ""}`}>
                <button
                    type="button"
                    className="rc-card-head"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? "" : report.slug)}
                >
                    <span>
                        <b>{report.title}</b>
                        <small>{hint(report)}</small>
                    </span>
                    <Icon name="chevron" size={18} />
                </button>
                {isOpen && (
                    <div className="rc-card-body">
                        {report.filters.length > 0 && (
                            <div className="rc-fields">
                                {report.filters.map(key => (
                                    <label key={key} className="field">
                                        <span>{FILTER_LABELS[key]}</span>
                                        {DATE_KEYS.includes(key) ? (
                                            <input
                                                type="date"
                                                value={current[key] || ""}
                                                max={key === "from" ? current.to || undefined : undefined}
                                                min={key === "to" ? current.from || undefined : undefined}
                                                onChange={e => set(key, e.target.value)}
                                            />
                                        ) : (
                                            <select value={current[key] || ""} onChange={e => set(key, e.target.value)}>
                                                {key === "exam" ? (
                                                    <>
                                                        <option value="">{ctx.exams[0]?.name || "Latest exam"}</option>
                                                        {options.exam.slice(1).map(o => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </>
                                                ) : (
                                                    <>
                                                        <option value="">
                                                            {key === "account" && report.slug === "account-statement"
                                                                ? ctx.defaultAccount || "Select account"
                                                                : DEFAULT_LABELS[key] ||
                                                                  (key === "student"
                                                                      ? "All students (summary)"
                                                                      : `Select ${FILTER_LABELS[key]}`)}
                                                        </option>
                                                        {options[key].map(o => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </>
                                                )}
                                            </select>
                                        )}
                                    </label>
                                ))}
                            </div>
                        )}
                        {badRange && <p className="rc-error">From date must be before To date.</p>}
                        <div className="rc-actions">
                            <button type="button" className="rc-show" disabled={badRange} onClick={() => show(report)}>
                                Show
                            </button>
                            {pickers(report).length > 0 && report.slug !== "account-statement" && (
                                <button
                                    type="button"
                                    className="rc-all"
                                    disabled={badRange}
                                    onClick={() => show(report, true)}
                                >
                                    All
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </section>
        );
    };
    return (
        <div className="operations-page report-hub rc-page">
            <header className="rc-hero">
                <span>School Management</span>
                <h1>Reports Control Center</h1>
                <p>Choose a module, open a report, set its filters and press Show to preview, print or export.</p>
            </header>
            <section className="rc-board">
                <nav className="rc-tabs" role="tablist">
                    {categories.map(category => (
                        <button
                            key={category}
                            type="button"
                            role="tab"
                            aria-selected={tab === category}
                            className={tab === category ? "active" : ""}
                            onClick={() => choose(category)}
                        >
                            <Icon name={CATEGORY_ICONS[category] || "logs"} size={16} />
                            {category}
                        </button>
                    ))}
                </nav>
                <div className="rc-grid">
                    {columns.map((list, i) => (
                        <div key={i} className="rc-col">
                            {list.map(card)}
                        </div>
                    ))}
                </div>
            </section>
            {preview && (
                <ReportPreview
                    report={preview.report}
                    picked={preview.filters}
                    ctx={ctx}
                    onClose={() => setPreview(null)}
                />
            )}
        </div>
    );
}
