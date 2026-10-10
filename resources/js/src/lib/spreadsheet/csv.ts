import { Cell, Sheet } from "./types";
import { triggerDownload } from "./download";

/* ---------------------------------- CSV ---------------------------------- */

const csvCell = (value: Cell) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const writeCsv = (filename: string, sheet: Sheet) => {
    const lines = [sheet.headers, ...sheet.rows].map(row => row.map(csvCell).join(","));
    // BOM so Excel opens UTF-8 names correctly
    triggerDownload(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
};

export const parseCsv = (text: string): string[][] => {
    const rows: string[][] = [];
    let row: string[] = [], field = "", quoted = false;
    const source = text.replace(/^﻿/, "");
    for (let i = 0; i < source.length; i++) {
        const char = source[i];
        if (quoted) {
            if (char === '"' && source[i + 1] === '"') { field += '"'; i++; }
            else if (char === '"') quoted = false;
            else field += char;
        } else if (char === '"') quoted = true;
        else if (char === ",") { row.push(field); field = ""; }
        else if (char === "\n" || char === "\r") {
            if (char === "\r" && source[i + 1] === "\n") i++;
            row.push(field); rows.push(row); row = []; field = "";
        } else field += char;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows.filter(cells => cells.some(cell => cell.trim() !== ""));
};
