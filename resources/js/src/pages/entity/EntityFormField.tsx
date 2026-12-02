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

/** A meaningful prompt for every config-driven form, even when its field has no custom copy. */
const placeholderFor = (field: Field) => {
    if (field.placeholder) return field.placeholder;
    const label = field.label.toLowerCase();
    if (field.type === "date") return `Select ${label}`;
    if (field.type === "month") return "Select month";
    if (field.type === "time") return "e.g. 08:30";
    if (field.type === "money") return "e.g. 0.00";
    if (field.type === "number") return "Enter a number";
    if (field.type === "email" || label.includes("email")) return "e.g. name@example.com";
    if (label.includes("phone")) return "e.g. 61 234 5678";
    if (label.includes("blood")) return "e.g. O+";
    if (label.includes("place of birth")) return "e.g. Hargeisa";
    if (label.includes("name")) return "e.g. Ahmed Ali";
    if (label.includes("address line")) return "e.g. House 12, Road 4";
    return `Enter ${label}`;
};

/** One labelled input of the add / edit form. */
export default function EntityFormField({ field, value, options, tableChoices, editing, firstLocked, disabled, onChange }: Props) {
    const readOnly = field.key === "id" && editing;
    const placeholder = placeholderFor(field);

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
                    <option value="">{disabled && field.dependsOn ? `Select ${field.dependsOn.replace(/Id$/, "").toLowerCase()} first` : `Select ${field.label.toLowerCase()}`}</option>
                    {options.map(o => <option key={o.value} value={o.value}>{o.pick || o.label}</option>)}
                </select>
            : field.type === "textarea"
                ? <textarea rows={3} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}/>
                : field.type === "date"
                    ? <DatePicker value={value} onChange={onChange} disabled={disabled} placeholder={placeholder} ariaLabel={field.label}/>
                : <input
                    readOnly={readOnly}
                    disabled={disabled}
                    type={inputType}
                    step={field.type === "money" ? "0.01" : undefined}
                    min={field.min}
                    max={field.max}
                    placeholder={placeholder}
                    value={value}
                    onChange={e => onChange(e.target.value)}/>}
        {field.fixed && <small className="field-hint">Filled automatically from the current academic context.</small>}
        {!field.fixed && field.hint && !options && <small className="field-hint">{field.hint}</small>}
    </label>;
}
