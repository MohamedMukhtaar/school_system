import Icon from "../../components/Icon";
import DatePicker from "../../components/DatePicker";
import SearchSelect from "../../components/SearchSelect";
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
        <SearchSelect value={filters.fee} onChange={fee => setFilters({ ...filters, fee })} choices={feeNames.map(n => ({ value: n, label: n }))} placeholder="All fees"/>
        <SearchSelect value={filters.classId} onChange={classId => setFilters({ ...filters, classId })} choices={db.classes.map(c => ({ value: c.id, label: c.name }))} placeholder="All classes"/>
        <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })} aria-label="Status">
            <option value="">All statuses</option>
            <option>Outstanding</option>
            <option>Unpaid</option>
            <option>Partial</option>
            <option>Paid</option>
            <option>Overdue</option>
            <option>Cancelled</option>
        </select>
        <SearchSelect value={filters.year} onChange={year => setFilters({ ...filters, year })} choices={years.map(y => ({ value: y, label: y }))} placeholder="All years"/>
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
