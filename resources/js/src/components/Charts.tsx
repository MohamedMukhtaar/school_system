import React from "react";
import Icon, { IconName } from "./Icon";

export type ChartItem = { label: string; value: number; hint?: string; tone?: "good" | "warn" | "bad" | "neutral" };

/** Horizontal bar list — used across reports for ranked comparisons. */
export function BarList({ items, max, suffix = "", decimals = 0 }: { items: ChartItem[]; max?: number; suffix?: string; decimals?: number }) {
    const top = max ?? Math.max(1, ...items.map(i => i.value));
    return <div className="bar-list">{items.map(item => <div key={item.label} className="bar-row">
        <span className="bar-label" title={item.label}>{item.label}</span>
        <span className="bar-track"><i className={item.tone || ""} style={{ width: `${Math.max(2, Math.min(100, (item.value / top) * 100))}%` }}/></span>
        <b className="bar-value">{item.value.toFixed(decimals)}{suffix}{item.hint && <small>{item.hint}</small>}</b>
    </div>)}{!items.length && <p className="chart-empty">No data for the selected filters.</p>}</div>;
}

const toneColors = ["#2563eb", "#0f766e", "#64748b", "#7c3aed", "#dc2626", "#94a3b8"];

/** Donut chart drawn with a conic gradient. */
export function Donut({ items, center, caption }: { items: ChartItem[]; center: React.ReactNode; caption?: string }) {
    const total = items.reduce((sum, i) => sum + i.value, 0) || 1;
    let start = 0;
    const stops = items.map((item, index) => { const end = start + (item.value / total) * 100; const stop = `${toneColors[index % toneColors.length]} ${start}% ${end}%`; start = end; return stop; });
    return <div className="donut-wrap">
        <div className="donut" style={{ background: `conic-gradient(${stops.join(",") || "#e6eaed 0 100%"})` }}><div><strong>{center}</strong>{caption && <small>{caption}</small>}</div></div>
        <div className="donut-legend">{items.map((item, index) => <p key={item.label}><i style={{ background: toneColors[index % toneColors.length] }}/>{item.label}<b>{item.value}</b><em>{((item.value / total) * 100).toFixed(0)}%</em></p>)}</div>
    </div>;
}

/** Vertical column chart for distributions (grades, months). */
export function ColumnChart({ items, suffix = "" }: { items: ChartItem[]; suffix?: string }) {
    const top = Math.max(1, ...items.map(i => i.value));
    return <div className="column-chart">{items.map(item => <div key={item.label}>
        <span className="column-value">{item.value}{suffix}</span>
        <span className={`column-bar ${item.tone || ""}`} style={{ height: `${Math.max(3, (item.value / top) * 100)}%` }}/>
        <small>{item.label}</small>
    </div>)}</div>;
}

const KPI_ICONS: IconName[] = ["dashboard", "users", "chart", "award"];

export function KpiRow({ items }: { items: { label: string; value: React.ReactNode; hint?: string; tone?: string; icon?: IconName }[] }) {
    return <div className="report-kpis">{items.map((item, i) => <article key={item.label} className={`report-kpi ${item.tone || "primary"}`}>
        <div className="kpi-top"><div><strong>{item.value}</strong><small>{item.label}</small></div><span className="kpi-icon"><Icon name={item.icon || KPI_ICONS[i % KPI_ICONS.length]} size={18}/></span></div>
        {item.hint && <p>{item.hint}</p>}
    </article>)}</div>;
}
