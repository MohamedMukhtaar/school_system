import Icon from "../../components/Icon";
import DatePicker from "../../components/DatePicker";
import { ChargeFilters, Db } from "./helpers";

type Props = {
    db: Db;
    filters: ChargeFilters;
    setFilters: (filters: ChargeFilters) => void;
    feeNames: string[];
    years: string[];
};

/** Fee, class, status, year and date-range filters shown in the charges table header. */
export default function ChargeFiltersBar({ db, filters, setFilters, feeNames, years }: Props) {
    return <>
        <select value={filters.fee} onChange={e => setFilters({ ...filters, fee: e.target.value })} aria-label="Fee">
            <option value="">All fees</option>
            {feeNames.map(n => <option key={n}>{n}</option>)}
        </select>
        <select value={filters.classId} onChange={e => setFilters({ ...filters, classId: e.target.value })} aria-label="Class">
            <option value="">All classes</option>
            {db.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })} aria-label="Status">
            <option value="">All statuses</option>
            <option>Outstanding</option>
            <option>Unpaid</option>
            <option>Partial</option>
            <option>Paid</option>
            <option>Overdue</option>
            <option>Cancelled</option>
        </select>
        <select value={filters.year} onChange={e => setFilters({ ...filters, year: e.target.value })} aria-label="Year">
            <option value="">All years</option>
            {years.map(y => <option key={y}>{y}</option>)}
        </select>
        <div className="charge-date-range" aria-label="Charge date range">
            <DatePicker value={filters.from} max={filters.to || undefined} onChange={from => setFilters({ ...filters, from })} placeholder="From date" ariaLabel="From date"/>
            <span>to</span>
            <DatePicker value={filters.to} min={filters.from || undefined} onChange={to => setFilters({ ...filters, to })} placeholder="To date" ariaLabel="To date"/>
        </div>
        {(filters.from || filters.to) && <button
            type="button"
            className="btn btn-light charge-clear"
            onClick={() => setFilters({ ...filters, from: "", to: "" })}
            title="Clear dates"
        ><Icon name="close" size={14}/></button>}
    </>;
}
