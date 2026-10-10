import { useMemo } from "react";
import type { Choice } from "../../components/SearchSelect";
import type { Collections } from "../../lib/schoolData";
import type { EntityConfig, Field } from "../../lib/entities";
import type { ChoiceMap, LabelFn } from "./helpers";

/** Options of every dropdown field (fixed options or taken from another module) and a label helper. */
export function useEntityChoices(config: EntityConfig, db: Collections, version: number) {
    const choices = useMemo(() => Object.fromEntries(config.fields.map(f => [
        f.key,
        f.choices ? f.choices(db) : f.options ? f.options.map(o => ({ value: o, label: o })) : null,
    ])) as Record<string, Choice[] | null>,
    [config, version]); // eslint-disable-line react-hooks/exhaustive-deps

    const label: LabelFn = (field: Field, value: unknown) => {
        const text = String(value ?? "");
        return field.choices ? choices[field.key]?.find(c => c.value === text)?.label ?? text : text;
    };

    return { choices: choices as ChoiceMap, label };
}
