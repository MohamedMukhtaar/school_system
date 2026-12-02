import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import Icon from "../../../components/Icon";
import PageHead from "../../../components/PageHead";
import FilterBar, { FilterDef } from "../../../components/FilterBar";
import DataTable, { sheetFromColumns } from "../../../components/DataTable";
import { BarList, ColumnChart, Donut, KpiRow } from "../../../components/Charts";
import { useT } from "../../../lib/i18n";
import { ExportFormat, exportSheet, fileStamp, exportPdf, printSheet } from "../../../lib/spreadsheet";
import { FilterKey, ReportDef } from "../types";
import { useReportData } from "../useReportData";
import { EMPTY_FILTERS, DATE_KEYS, FILTER_LABELS, filterOptions } from "../filters";
import { REPORTS } from "../definitions";

export default function ReportView({ report }: { report: ReportDef }) {
    const navigate = useNavigate();
    const { tr } = useT();
    const ctx = useReportData();
    const { search } = useLocation();
    // filters chosen on the Reports Control Center arrive in the URL
    const [picked, setFilters] = useState<Record<string, string>>(() =>
        Object.fromEntries([...new URLSearchParams(search)].filter(([k]) => report.filters.includes(k as FilterKey))),
    );
    const filters = { ...EMPTY_FILTERS, ...picked } as Record<FilterKey, string>;
    const built = useMemo(
        () => report.build(ctx, filters),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
            report,
            ctx.students,
            ctx.teachers,
            ctx.classes,
            ctx.exams,
            ctx.results,
            ctx.grades,
            ctx.timetable,
            ctx.attendance,
            ctx.feePayments,
            picked,
        ],
    );
    const filterText = (Object.entries(filters) as [FilterKey, string][])
        .filter(([, v]) => v)
        .map(([k, v]) => (k === "class" ? ctx.className(v) : k === "exam" ? ctx.exams.find(e => e.id === v)?.name : v))
        .join(" · ");
    const shown = useRef<{ id: string }[]>(built.rows);
    const plainKpis = built.kpis.map(k => ({
        label: k.label,
        value: typeof k.value === "string" || typeof k.value === "number" ? k.value : "",
    }));
    // exports follow the table: filters, search text, sort order and any ticked rows
    const exportReport = (format: ExportFormat) => {
        const sheet = sheetFromColumns(built.columns, shown.current);
        const note = `${filterText || "All records"} - ${shown.current.length} rows`;
        if (format === "print") printSheet(report.title, sheet, note, plainKpis);
        else if (format === "pdf") exportPdf(fileStamp(report.title), report.title, sheet, note);
        else exportSheet(format, report.title, sheet);
    };
    const options = filterOptions(ctx);
    const filterDefs: FilterDef[] = report.filters
        .filter(key => !DATE_KEYS.includes(key))
        .map(key =>
            key === "exam"
                ? {
                      key,
                      label: "Exam",
                      allLabel: `${ctx.exams[0]?.name || "Exam"} (default)`,
                      options: options.exam.slice(1),
                  }
                : { key, label: FILTER_LABELS[key], options: options[key] },
        );

    return (
        <div className="operations-page report-view">
            <PageHead
                title={report.title}
                breadcrumb="Reports"
                description={report.description}
                onExport={exportReport}
            >
                <button className="btn btn-light" onClick={() => navigate("/reports")}>
                    <Icon name="arrowLeft" size={15} /> {tr("Reports")}
                </button>
            </PageHead>
            <div className="report-switcher no-print">
                {REPORTS.filter(r => r.category === report.category).map(r => (
                    <Link key={r.slug} to={`/reports/${r.slug}`} className={r.slug === report.slug ? "active" : ""}>
                        {r.title}
                    </Link>
                ))}
            </div>

            <KpiRow items={built.kpis} />
            {built.charts.length > 0 && (
                <div className={`report-charts ${built.charts.length === 1 ? "single" : ""}`}>
                    {built.charts.map(chart => (
                        <section key={chart.title} className="panel">
                            <div className="panel-heading">
                                <div>
                                    <h2>{chart.title}</h2>
                                    {chart.subtitle && <p>{chart.subtitle}</p>}
                                </div>
                            </div>
                            {chart.kind === "bar" ? (
                                <BarList
                                    items={chart.items}
                                    max={chart.max}
                                    suffix={chart.suffix}
                                    decimals={chart.decimals}
                                />
                            ) : chart.kind === "column" ? (
                                <ColumnChart items={chart.items} suffix={chart.suffix} />
                            ) : (
                                <Donut items={chart.items} center={chart.center} caption={chart.caption} />
                            )}
                        </section>
                    ))}
                </div>
            )}
            <DataTable
                rows={built.rows}
                columns={built.columns}
                title={report.title}
                viewRef={shown}
                filters={<FilterBar filters={filterDefs} values={picked} onChange={setFilters} />}
                selectable
                initialSort={built.sort}
                pageSize={25}
            />
        </div>
    );
}
