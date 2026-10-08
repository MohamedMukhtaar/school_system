import { useCallback, useRef, useState } from "react";

const snapshot = (form: HTMLFormElement) => Array.from(form.elements).map(element => {
    const field = element as HTMLInputElement;
    return field.type === "checkbox" || field.type === "radio" ? String(field.checked) : field.value ?? "";
}).join("\u0001");

/**
 * Keeps a Save button disabled until an uncontrolled form really differs from what was loaded or
 * last saved: typing a value back to the original disables it again. Spread `bind` onto the <form>.
 */
export function useFormDirty() {
    const form = useRef<HTMLFormElement | null>(null);
    const baseline = useRef("");
    const [changed, setChanged] = useState(false);
    // toggles and remove buttons hold their state outside the form fields, so they are tracked separately
    const [toggled, setToggled] = useState(false);
    const compare = useCallback(() => { if (form.current) setChanged(snapshot(form.current) !== baseline.current); }, []);
    const reset = useCallback(() => {
        setChanged(false); setToggled(false);
        // wait for React to render the saved values before taking the new baseline
        setTimeout(() => { if (form.current) baseline.current = snapshot(form.current); }, 0);
    }, []);
    const ref = useCallback((node: HTMLFormElement | null) => {
        form.current = node;
        if (node) { baseline.current = snapshot(node); setChanged(false); setToggled(false); }
    }, []);
    return {
        dirty: changed || toggled,
        reset,
        bind: {
            ref,
            onInput: compare,
            onChange: compare,
            onClick: (event: React.MouseEvent<HTMLFormElement>) => { if ((event.target as HTMLElement).closest('button[type="button"]')) setToggled(true); },
        },
    };
}
