import { escapeHtml } from "./print";

/* --------------------------- Name before saving ---------------------------- */
// Every print, PDF, Excel and CSV first asks for a name: files are saved under it and printouts use it as their header.

export type SaveKind = "pdf" | "xlsx" | "csv" | "print";
const SAVE_TEXT: Record<SaveKind, { title: string; button: string; hint: string }> = {
    pdf: { title: "Download PDF", button: "Download", hint: "The PDF is saved with this name and shows it as its title." },
    xlsx: { title: "Download Excel", button: "Download", hint: "The Excel file is saved with this name." },
    csv: { title: "Download CSV", button: "Download", hint: "The CSV file is saved with this name." },
    print: { title: "Print", button: "Print", hint: "This name is printed as the header of the page." },
};
/** Characters Windows and macOS do not allow in file names are removed. */
export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "export";

/** Shows a small dialog asking for the document name. Resolves to the name, or null when cancelled. */
export function askExportName(suggested: string, kind: SaveKind): Promise<string | null> {
    return new Promise(resolve => {
        const text = SAVE_TEXT[kind];
        const layer = document.createElement("div");
        layer.className = "export-name-layer";
        layer.setAttribute("role", "dialog");
        layer.setAttribute("aria-modal", "true");
        layer.innerHTML = `<div class="export-name-backdrop"></div><form class="export-name-card">
            <h2>${escapeHtml(text.title)}</h2>
            <label><span>Name</span><input name="name" maxlength="120" autocomplete="off" required/></label>
            <p>${escapeHtml(text.hint)}</p>
            <div class="export-name-actions"><button type="button" class="btn btn-cancel" data-cancel>Cancel</button><button type="submit" class="btn btn-primary">${escapeHtml(text.button)}</button></div>
        </form>`;
        const input = layer.querySelector("input")!;
        input.value = suggested.trim();
        const done = (value: string | null) => { document.removeEventListener("keydown", onKey, true); layer.remove(); resolve(value); };
        const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); done(null); } };
        layer.querySelector("form")!.addEventListener("submit", event => { event.preventDefault(); const value = input.value.trim(); if (value) done(value); else input.focus(); });
        layer.querySelector("[data-cancel]")!.addEventListener("click", () => done(null));
        layer.querySelector(".export-name-backdrop")!.addEventListener("click", () => done(null));
        document.addEventListener("keydown", onKey, true);
        document.body.appendChild(layer);
        setTimeout(() => { input.focus(); input.select(); }, 0);
    });
}
