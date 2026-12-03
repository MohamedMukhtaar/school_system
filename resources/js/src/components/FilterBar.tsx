import React from "react";
import { useT } from "../lib/i18n";
import Icon from "./Icon";
import DatePicker from "./DatePicker";
import SearchSelect from "./SearchSelect";

export type FilterDef = { key: string; label: string; options: { value: string; label: string }[]; allLabel?: string; searchable?: boolean };

const plural = (label: string) => /(s|x|ch|sh)$/i.test(label) ? `${label}es` : /[^aeiou]y$/i.test(label) ? `${label.slice(0, -1)}ies` : `${label}s`;
const isSearchableFilter = (f: FilterDef) => f.searchable !== false && (
    f.searchable
    || f.options.length > 5
    || /(class|student|teacher|staff|parent|subject|level|stage|room|shift|term|exam|charge|category|fee|employee|year|branch|address|account|payee|role|module)/i.test(f.key)
);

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
    const { tr } = useT();
    const active = Object.values(values).filter(Boolean).length;
    if (!filters.length && !dateLabel && !children) return null;
    const controls = <>
        {filters.map(f => isSearchableFilter(f)
            ? <div key={f.key} className={`filter-bar-search ${values[f.key] ? "is-set" : ""}`}>
                <SearchSelect
                    value={values[f.key] || ""}
                    onChange={v => onChange({ ...values, [f.key]: v })}
                    choices={f.options}
                    placeholder={f.allLabel || `All ${plural(f.label)}`}
                />
            </div>
            : <select key={f.key} className={values[f.key] ? "is-set" : ""} value={values[f.key] || ""} onChange={e => onChange({ ...values, [f.key]: e.target.value })} aria-label={tr(f.label)}>
                <option value="">{tr(f.allLabel || `All ${plural(f.label)}`)}</option>
                {f.options.map(o => <option key={o.value} value={o.value}>{tr(o.label)}</option>)}
            </select>)}
        {dateLabel && <div className="filter-bar-dates" title={tr(dateLabel)}>
            <DatePicker value={values.from || ""} max={values.to || undefined} onChange={from => onChange({ ...values, from })} ariaLabel={`${tr(dateLabel)} ${tr("From date")}`}/>
            <span>{tr("to")}</span>
            <DatePicker value={values.to || ""} min={values.from || undefined} onChange={to => onChange({ ...values, to })} ariaLabel={`${tr(dateLabel)} ${tr("To date")}`}/>
        </div>}
        {children}
        <button className="filter-bar-reset" disabled={!active} onClick={() => onChange({})} title={tr("Reset filters")} aria-label={tr("Reset filters")}><Icon name="refresh" size={15}/>{active > 0 && <b>{active}</b>}</button>
    </>;
    return <div className="filter-inline no-print" role="group" aria-label="Filters">{controls}</div>;
}
