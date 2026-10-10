import { ValueMode, feeNames } from "../../lib/pricing";

/** Percentage / Fixed switch used in the rule and student forms. */
export function ModeSwitch({ value, onChange, disabled }: { value: ValueMode; onChange: (mode: ValueMode) => void; disabled?: boolean }) {
    return <div className="pe-mode" role="radiogroup">
        {(["Percentage", "Fixed"] as ValueMode[]).map(mode => (
            <button
                type="button"
                key={mode}
                role="radio"
                aria-checked={value === mode}
                disabled={disabled}
                className={value === mode ? "active" : ""}
                onClick={() => onChange(mode)}
            >
                {mode === "Percentage" ? "Percentage (%)" : "Fixed ($)"}
            </button>
        ))}
    </div>;
}

/** One checkbox per fee name; an empty selection means "all fees". */
export function FeeChecks({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
    return <div className="pe-chips">
        {feeNames().map(fee => (
            <label key={fee} className="set-check">
                <input
                    type="checkbox"
                    checked={value.includes(fee)}
                    onChange={e => onChange(e.target.checked ? [...value, fee] : value.filter(f => f !== fee))}
                /> {fee}
            </label>
        ))}
    </div>;
}
