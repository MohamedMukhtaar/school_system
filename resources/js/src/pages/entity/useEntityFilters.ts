import { useMemo, useState } from "react";
import type { FilterDef } from "../../components/FilterBar";
import type { Rec } from "../../lib/schoolData";
import type { EntityConfig } from "../../lib/entities";
import type { ChoiceMap } from "./helpers";

/** Filter bar definitions, filter values and the rows that pass them. */
export function useEntityFilters(config: EntityConfig, rows: Rec[], choices: ChoiceMap) {
    const [filters, setFilters] = useState<Record<string, string>>({});

    // every dropdown field with a manageable number of options becomes a one-line filter
    const filterDefs: FilterDef[] = config.fields
        .filter(f => f.filter !== false && choices[f.key] && choices[f.key]!.length <= 40)
        .map(f => ({ key: f.key, label: f.label, options: choices[f.key]! }));

    const dateField = config.fields.find(f => f.key === config.dateFilter);

    const visible = useMemo(() => rows.filter(r =>
        config.fields.every(f => !filters[f.key] || String(r[f.key]) === filters[f.key])
        && (!dateField || (
            (!filters.from || String(r[dateField.key] || "") >= filters.from)
            && (!filters.to || String(r[dateField.key] || "") <= filters.to)
        ))), [rows, filters, config, dateField]);

    return { filters, setFilters, filterDefs, dateField, visible };
}
