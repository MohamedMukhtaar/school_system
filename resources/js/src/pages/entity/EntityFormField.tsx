import SearchSelect, { Choice } from "../../components/SearchSelect";
import DatePicker from "../../components/DatePicker";
import type { Field } from "../../lib/entities";
import { money } from "./helpers";

type Props = {
    field: Field;
    value: string;
    /** Choices shown in the form (may be richer than the table's). */
    options: Choice[] | null;
    /** Choices used by the table (to show a locked value by its label). */
    tableChoices: Choice[] | null;
    editing: boolean;
    /** The first locked field shows the reason why it cannot be changed. */
    firstLocked: boolean;
    disabled?: boolean;
    onChange: (value: string) => void;
};

const INPUT_TYPES = ["date", "month", "time", "email", "number"];

/** One labelled input of the add / edit form. */
export default function EntityFormField({ field, value, options, tableChoices, editing, firstLocked, disabled, onChange }: Props) {
    const readOnly = field.key === "id" && editing;

    if (editing && field.lockOnEdit) {
        // the value is fixed once saved: show it, but it cannot be changed here
        const shown = tableChoices?.find(o => o.value === value)?.label
            ?? (field.type === "money" && value !== "" ? money(Number(value)) : value);
        return <label className={`field field-${field.key} ${field.full ? "full" : ""}`}>
            <span>{field.label}</span>
            <input readOnly disabled value={String(shown || "—")}/>
            {firstLocked && <small className="field-hint">{field.lockOnEdit}</small>}
        </label>;
    }

    const inputType = field.type === "money"
        ? "number"
        : field.type && INPUT_TYPES.includes(field.type) ? field.type : "text";

    return <label className={`field field-${field.key} ${field.full ? "full" : ""}`}>
        <span>{field.label}{field.required && <i> *</i>}</span>
        {options
            ? options.length > 12
                ? <SearchSelect
                    value={value}
                    onChange={v => onChange(v)}
                    choices={options}
                    disabled={disabled}
                    placeholder={disabled && field.dependsOn ? `Select ${field.dependsOn.replace(/Id$/, "").toLowerCase()} first` : `Select ${field.label.toLowerCase()}`}/>
                : <select value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>
                    <option value="">{disabled && field.dependsOn ? `Select ${field.dependsOn.replace(/Id$/, "").toLowerCase()} first` : "Select"}</option>
                    {options.map(o => <option key={o.value} value={o.value}>{o.pick || o.label}</option>)}
                </select>
            : field.type === "textarea"
                ? <textarea rows={3} value={value} onChange={e => onChange(e.target.value)} placeholder={field.placeholder}/>
                : field.type === "date"
                    ? <DatePicker value={value} onChange={onChange} disabled={disabled} placeholder={field.placeholder || "Select date"} ariaLabel={field.label}/>
                : <input
                    readOnly={readOnly}
                    type={inputType}
                    step={field.type === "money" ? "0.01" : undefined}
                    min={field.min}
                    max={field.max}
                    placeholder={field.placeholder}
                    value={value}
                    onChange={e => onChange(e.target.value)}/>}
        {field.fixed && <small className="field-hint">Filled automatically from the current academic context.</small>}
        {!field.fixed && field.hint && !options && <small className="field-hint">{field.hint}</small>}
    </label>;
}
