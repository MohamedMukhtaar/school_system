import React from "react";
import Icon from "./Icon";

export type FilterDef = { key: string; label: string; options: { value: string; label: string }[]; allLabel?: string };

const plural = (label: string) => /(s|x|ch|sh)$/i.test(label) ? `${label}es` : /[^aeiou]y$/i.test(label) ? `${label.slice(0, -1)}ies` : `${label}s`;

type Props = {
    filters: FilterDef[];
    values: Record<string, string>;
    onChange: (values: Record<string, string>) => void;
    /** Adds a From / To date pair stored under values.from and values.to. */
    dateLabel?: string;
    children?: React.ReactNode;
};

/** One-line filters placed in a datatable's search line; scrolls sideways when crowded. */
export default function FilterBar({ filters, values, onChange, dateLabel, children }: Props) {
    const active = Object.values(values).filter(Boolean).length;
    if (!filters.length && !dateLabel && !children) return null;
    const controls = <>
        {filters.map(f => <select key={f.key} className={values[f.key] ? "is-set" : ""} value={values[f.key] || ""} onChange={e => onChange({ ...values, [f.key]: e.target.value })} aria-label={f.label}>
            <option value="">{f.allLabel || `All ${plural(f.label)}`}</option>
            {f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>)}
        {dateLabel && <div className="filter-bar-dates" title={dateLabel}>
            <input type="date" className={values.from ? "is-set" : ""} value={values.from || ""} max={values.to || undefined} onChange={e => onChange({ ...values, from: e.target.value })} aria-label={`${dateLabel} from`}/>
            <span>to</span>
            <input type="date" className={values.to ? "is-set" : ""} value={values.to || ""} min={values.from || undefined} onChange={e => onChange({ ...values, to: e.target.value })} aria-label={`${dateLabel} to`}/>
        </div>}
        {children}
        <button className="filter-bar-reset" disabled={!active} onClick={() => onChange({})} title="Reset filters" aria-label="Reset filters"><Icon name="refresh" size={15}/>{active > 0 && <b>{active}</b>}</button>
    </>;
    return <div className="filter-inline no-print" role="group" aria-label="Filters">{controls}</div>;
}
