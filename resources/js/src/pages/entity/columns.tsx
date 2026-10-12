import { useMemo } from "react";
import StatusBadge from "../../components/StatusBadge";
import { PersonCell } from "../../components/Avatar";
import type { Column } from "../../components/DataTable";
import { Collections, formatDate, Rec, SYSTEM_ACTOR } from "../../lib/schoolData";
import type { EntityConfig, Field } from "../../lib/entities";
import { ChoiceMap, LabelFn, money, monthLabel } from "./helpers";

const clockLabel = (value: unknown) => {
    const match = String(value ?? "").match(/^(\d{1,2}):(\d{2})/);
    if (!match) return String(value ?? "");
    const hour = Number(match[1]);
    return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
};

/** Sort / search / export value of a field cell. */
const cellValue = (f: Field, r: Rec, label: LabelFn) =>
    f.type === "money" || f.type === "number"
        ? Number(r[f.key] ?? 0)
        : f.type === "date" || f.type === "month"
            ? String(r[f.key] ?? "")
            : f.type === "time"
                ? clockLabel(r[f.key])
            : label(f, r[f.key]);

/** Rendered content of a field cell. */
function renderCell(config: EntityConfig, f: Field, r: Rec, label: LabelFn) {
    const raw = r[f.key];
    if (config.person?.nameKey === f.key) {
        const subField = config.person.subKey ? config.fields.find(x => x.key === config.person!.subKey) || f : f;
        return <PersonCell
            name={String(raw)}
            sub={config.person.subKey ? label(subField, r[config.person.subKey]) : undefined}
            photo={r.photo ? String(r.photo) : undefined}/>;
    }
    if (f.type === "money") return raw === "" || raw === undefined ? "—" : money(Number(raw));
    if (f.type === "date") return formatDate(String(raw ?? ""));
    if (f.type === "time") return clockLabel(raw) || "—";
    if (f.type === "textarea") {
        const text = String(raw ?? "");
        return text ? <span className="cell-long" title={text}>{text}</span> : "—";
    }
    if (f.type === "month") return monthLabel(String(raw ?? ""));
    const text = label(f, raw);
    return config.primary === f.key ? <b className="text-title">{text || "—"}</b> : text || "—";
}

/** Datatable columns of a module: id, every listed field, extra columns, status and "Who". */
export function useEntityColumns(
    config: EntityConfig,
    db: Collections,
    version: number,
    choices: ChoiceMap,
    label: LabelFn,
    statusField: Field | undefined,
) {
    return useMemo<Column<Rec>[]>(() => {
        const cols: Column<Rec>[] = [
            { key: "id", header: config.idLabel, render: r => <span className="record-id">{r.id}</span> },
        ];
        // every form field has its column (long text is shortened in the cell, full text in the tooltip)
        const tableFields = config.fields
            .filter(f => f.key !== "id" && f.key !== "status" && (f.list ?? true));
        if (config.tableOrder) tableFields.sort((a, b) => config.tableOrder!.indexOf(a.key) - config.tableOrder!.indexOf(b.key));
        tableFields
            .forEach(f => cols.push({
                key: f.key,
                header: f.tableLabel || f.label,
                value: r => cellValue(f, r, label),
                render: r => renderCell(config, f, r, label),
            }));
        cols.push(...(config.extraColumns?.(db) || []));
        if (statusField) {
            cols.push({ key: "status", header: "Status", render: r => <StatusBadge value={String(r.status || "")}/> });
        }
        // last column before the actions: the user who added or last changed the record
        cols.push({ key: "updatedBy", header: "Who", value: r => String(r.updatedBy || SYSTEM_ACTOR) });
        return cols;
    }, [config, version, choices]); // eslint-disable-line react-hooks/exhaustive-deps
}
