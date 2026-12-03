import React, { useEffect, useMemo, useState } from "react";
import { useT } from "../lib/i18n";
import Icon from "./Icon";
import { Cell, Sheet } from "../lib/spreadsheet";

export type Column<T> = {
    key: string;
    header: string;
    /** Cell renderer; defaults to the plain value. */
    render?: (row: T, index: number) => React.ReactNode;
    /** Plain value used for search, sort and export; defaults to row[key]. */
    value?: (row: T) => string | number;
    sortable?: boolean;
    align?: "left" | "right" | "center";
    /** Set false to leave the column out of exports (e.g. avatars). */
    exportable?: boolean;
    className?: string;
};

type Props<T extends { id: string }> = {
    rows: T[];
    columns: Column<T>[];
    title: string;
    searchPlaceholder?: string;
    /** Extra controls rendered next to the search box (filters, selects). */
    filters?: React.ReactNode;
    actions?: (row: T) => React.ReactNode;
    selectable?: boolean;
    bulkActions?: (selected: T[], clear: () => void) => React.ReactNode;
    /** Receives the rows as currently shown (search, sort and selection applied) so page-level exports match the table. */
    viewRef?: React.MutableRefObject<T[]>;
    pageSize?: number;
    emptyText?: string;
    /** Enables vertical scrolling with a sticky header. */
    maxHeight?: number;
    rowClassName?: (row: T) => string;
    /** Optional row action. Clicks on controls inside the row are left to those controls. */
    onRowClick?: (row: T) => void;
    footer?: React.ReactNode;
    initialSort?: { key: string; dir: "asc" | "desc" };
};

const plain = <T,>(column: Column<T>, row: T): string | number => {
    if (column.value) return column.value(row);
    const raw = (row as Record<string, unknown>)[column.key];
    return typeof raw === "number" ? raw : raw === null || raw === undefined ? "" : String(raw);
};

/** Builds an export sheet from table columns (skips columns marked exportable: false). */
export const sheetFromColumns = <T,>(columns: Column<T>[], rows: T[]): Sheet => {
    const exportColumns = columns.filter(column => column.exportable !== false);
    return { headers: exportColumns.map(c => c.header), rows: rows.map(row => exportColumns.map(c => plain(c, row) as Cell)) };
};

const pageList =(current: number, total: number): (number | "…")[] => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages: (number | "…")[] = [1];
    const start = Math.max(2, current - 1), end = Math.min(total - 1, current + 1);
    if (start > 2) pages.push("…");
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < total - 1) pages.push("…");
    pages.push(total);
    return pages;
};

export default function DataTable<T extends { id: string }>({ rows, columns, title, searchPlaceholder = "Search", filters, actions, selectable = true, bulkActions, viewRef, pageSize = 10, emptyText = "No records found.", maxHeight, rowClassName, onRowClick, footer, initialSort }: Props<T>) {
    const { tr } = useT();
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(initialSort || null);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(pageSize);
    const [selected, setSelected] = useState<Set<string>>(new Set());

    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();
        const matches = query ? rows.filter(row => columns.some(column => String(plain(column, row)).toLowerCase().includes(query))) : rows;
        if (!sort) return matches;
        const column = columns.find(c => c.key === sort.key);
        if (!column) return matches;
        const factor = sort.dir === "asc" ? 1 : -1;
        return [...matches].sort((a, b) => {
            const x = plain(column, a), y = plain(column, b);
            return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * factor;
        });
    }, [rows, columns, search, sort]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    useEffect(() => { setPage(1); }, [search, perPage, rows.length]);
    useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);
    // drop selections for rows that no longer exist
    useEffect(() => { setSelected(current => { const ids = new Set(rows.map(r => r.id)); const next = new Set([...current].filter(id => ids.has(id))); return next.size === current.size ? current : next; }); }, [rows]);

    const visible = filtered.slice((page - 1) * perPage, page * perPage);
    const selectedRows = rows.filter(row => selected.has(row.id));
    const allVisibleSelected = visible.length > 0 && visible.every(row => selected.has(row.id));
    const toggleAll = () => setSelected(current => { const next = new Set(current); visible.forEach(row => allVisibleSelected ? next.delete(row.id) : next.add(row.id)); return next; });
    const toggle = (id: string) => setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
    const clear = () => setSelected(new Set());
    const cycleSort = (key: string) => setSort(current => !current || current.key !== key ? { key, dir: "asc" } : current.dir === "asc" ? { key, dir: "desc" } : null);

    // header export / print buttons use this: the selected rows if any, otherwise everything that matches
    useEffect(() => { if (viewRef) viewRef.current = selected.size ? filtered.filter(row => selected.has(row.id)) : filtered; });

    const from = filtered.length ? (page - 1) * perPage + 1 : 0;
    const to = Math.min(page * perPage, filtered.length);

    return <section className="panel school-table-panel template-datatable data-table">
        <div className="panel-toolbar dt-toolbar">
            <div className="table-search"><Icon name="search" size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder={tr(searchPlaceholder)} aria-label={tr(searchPlaceholder)}/>{search && <button className="dt-clear" onClick={() => setSearch("")} aria-label={tr("Clear search")}><Icon name="close" size={12}/></button>}</div>
            {filters && <div className="table-tools">{filters}</div>}
        </div>
        {selectable && selectedRows.length > 0 && <div className="dt-bulkbar"><span>{tr(`${selectedRows.length} selected`)}</span><button className="text-button" onClick={clear}>{tr("Clear selection")}</button><div>{bulkActions?.(selectedRows, clear)}</div></div>}
        <div className={`table-wrap ${maxHeight ? "dt-scroll" : ""}`} style={maxHeight ? { maxHeight } : undefined}>
            <table>
                <thead><tr>
                    {selectable && <th className="dt-check"><input type="checkbox" checked={allVisibleSelected} ref={box => { if (box) box.indeterminate = !allVisibleSelected && visible.some(row => selected.has(row.id)); }} onChange={toggleAll} aria-label="Select all on page"/></th>}
                    {columns.map(column => <th key={column.key} className={`${column.className || ""} ${column.align ? `align-${column.align}` : ""}`}>
                        {column.sortable === false ? tr(column.header) : <button className={`dt-sort ${sort?.key === column.key ? sort.dir : ""}`} onClick={() => cycleSort(column.key)}>{tr(column.header)}<span aria-hidden="true"/></button>}
                    </th>)}
                    {actions && <th className="dt-actions-head">{tr("Action")}</th>}
                </tr></thead>
                <tbody>
                    {visible.map((row, index) => <tr
                        key={row.id}
                        className={`${selected.has(row.id) ? "is-selected" : ""} ${onRowClick ? "is-clickable" : ""} ${rowClassName?.(row) || ""}`}
                        onClick={onRowClick ? event => {
                            const target = event.target as HTMLElement;
                            if (!target.closest("button, a, input, select, textarea, label")) onRowClick(row);
                        } : undefined}
                        onKeyDown={onRowClick ? event => {
                            if ((event.key === "Enter" || event.key === " ") && !(event.target as HTMLElement).closest("button, a, input, select, textarea, label")) {
                                event.preventDefault();
                                onRowClick(row);
                            }
                        } : undefined}
                        tabIndex={onRowClick ? 0 : undefined}
                    >
                        {selectable && <td className="dt-check"><input type="checkbox" checked={selected.has(row.id)} onChange={() => toggle(row.id)} aria-label={`Select ${row.id}`}/></td>}
                        {columns.map(column => <td key={column.key} className={`${column.className || ""} ${column.align ? `align-${column.align}` : ""}`}>{column.render ? column.render(row, index) : plain(column, row)}</td>)}
                        {actions && <td><div className="row-actions">{actions(row)}</div></td>}
                    </tr>)}
                    {!visible.length && <tr><td className="dt-empty" colSpan={columns.length + (selectable ? 1 : 0) + (actions ? 1 : 0)}><Icon name="search" size={22}/><b>{tr(emptyText)}</b><span>{search ? tr("Try a different search term or clear the filters.") : tr("Add a record or import a file to get started.")}</span></td></tr>}
                </tbody>
                {footer && <tfoot>{footer}</tfoot>}
            </table>
        </div>
        <div className="datatable-footer">
            <div>{tr("Row Per Page")} <select value={perPage} onChange={e => setPerPage(Number(e.target.value))}>{[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select> {tr("Entries")} <span className="dt-range">{from}–{to} / {filtered.length}</span></div>
            <div className="circle-pagination dt-pages">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} aria-label="Previous page">‹</button>
                {pageList(page, totalPages).map((p, i) => p === "…" ? <span key={`gap-${i}`} className="dt-gap">…</span> : p === page ? <b key={p}>{p}</b> : <button key={p} className="dt-page" onClick={() => setPage(p)}>{p}</button>)}
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} aria-label="Next page">›</button>
            </div>
        </div>
    </section>;
}
