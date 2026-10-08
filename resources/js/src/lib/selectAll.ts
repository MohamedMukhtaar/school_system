import { ChangeEvent } from "react";

const rowBoxes = (table: HTMLTableElement | null) => Array.from(table?.querySelectorAll<HTMLInputElement>('tbody td:first-child input[type="checkbox"]') || []);

/**
 * Select-all for simple tables whose row checkboxes are plain (uncontrolled) inputs.
 * Spread `selectAllProps` on the header checkbox and `rowCheckProps` on each row checkbox.
 */
export const selectAllProps = {
    "aria-label": "Select all rows",
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
        const header = event.currentTarget;
        header.indeterminate = false;
        rowBoxes(header.closest("table")).forEach(box => { box.checked = header.checked; });
    },
};

export const rowCheckProps = {
    "aria-label": "Select row",
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
        const table = event.currentTarget.closest("table");
        const header = table?.querySelector<HTMLInputElement>('thead input[type="checkbox"]');
        if (!header) return;
        const boxes = rowBoxes(table), checked = boxes.filter(box => box.checked).length;
        header.checked = checked > 0 && checked === boxes.length;
        header.indeterminate = checked > 0 && checked < boxes.length;
    },
};
