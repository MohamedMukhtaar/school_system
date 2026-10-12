import { Cell, Sheet } from "./types";

/* ------------------------------- Print / PDF ------------------------------ */

export const escapeHtml = (value: Cell) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Prints arbitrary HTML in a hidden frame; the browser dialog offers "Save as PDF". */
export const openPrint = (title: string, body: string, landscape = false) => {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
        @page{size:A4 ${landscape ? "landscape" : "portrait"};margin:0}
        *{box-sizing:border-box}body{font:11px/1.45 Inter,Segoe UI,Arial,sans-serif;color:#1b2850;margin:0;padding:14mm}
        .print-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #fe9f43;padding-bottom:10px;margin-bottom:14px}
        .print-head h1{font-size:18px;margin:0 0 3px}.print-head p{margin:0;color:#637381}
        .print-meta{text-align:right;color:#637381;font-size:10px}
        table{width:100%;border-collapse:collapse;margin-bottom:14px}th{background:#f7f8f9;text-align:left;font-weight:600}
        th,td{border:1px solid #e3e7eb;padding:6px 8px;vertical-align:top}tr{page-break-inside:avoid}
        tr.break-row td{background:#fff1dc;color:#8a4b08;font-weight:600;border-color:#f4c98f}
        .kpis{display:flex;gap:8px;margin-bottom:14px}.kpis div{flex:1;border:1px solid #e3e7eb;border-radius:6px;padding:8px}.kpis small{display:block;color:#637381}.kpis b{font-size:15px}
        .page-break{page-break-after:always}
    </style></head><body>${body}</body></html>`);
    doc.close();
    const run = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); setTimeout(() => frame.remove(), 1500); };
    if (doc.readyState === "complete") setTimeout(run, 150); else frame.onload = run;
};

export const printHeader = (title: string, subtitle = "") => {
    const schoolName = document.querySelector<HTMLImageElement>(".organization-logo")?.alt || document.title || "School";
    const username = document.querySelector<HTMLElement>(".header-profile")?.title
        || document.querySelector<HTMLImageElement>(".header-profile img")?.alt
        || "User";
    return `<div class="print-head"><div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div><div class="print-meta"><b>${escapeHtml(schoolName)}</b><br/>By ${escapeHtml(username)}</div></div>`;
};

const isBreakRow = (row: Cell[]) => /\bbreak\b/i.test(String(row[0] ?? ""));

export const printTableHtml = (sheet: Sheet) => `<table><thead><tr>${sheet.headers.map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${sheet.rows.map(row => `<tr${isBreakRow(row) ? ' class="break-row"' : ""}>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

export const sheetPrint = (title: string, sheet: Sheet, subtitle = "", kpis: { label: string; value: Cell }[] = []) => openPrint(title,
    printHeader(title, subtitle || `${sheet.rows.length} record${sheet.rows.length === 1 ? "" : "s"}`) +
    (kpis.length ? `<div class="kpis">${kpis.map(k => `<div><small>${escapeHtml(k.label)}</small><b>${escapeHtml(k.value)}</b></div>`).join("")}</div>` : "") +
    printTableHtml(sheet), sheet.headers.length > 7);
