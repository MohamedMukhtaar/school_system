// Dependency-free spreadsheet helpers: .xlsx / .csv export and import, and print-to-PDF.
// The .xlsx writer produces a minimal, valid Office Open XML workbook (stored zip entries);
// the reader inflates entries with the browser's native DecompressionStream.

export type Cell = string | number | null | undefined;
export type Sheet = { headers: string[]; rows: Cell[][] };
export type ParsedRow = Record<string, string>;

const encoder = new TextEncoder();

const today = () => new Date().toISOString().slice(0, 10);
export const fileStamp = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${today()}`;

const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/* ---------------------------------- CSV ---------------------------------- */

const csvCell = (value: Cell) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const exportCsv = (filename: string, sheet: Sheet) => {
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

/* ------------------------------ ZIP (stored) ------------------------------ */

const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
    }
    return table;
})();

const crc32 = (bytes: Uint8Array) => {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
};

const zip = (files: { name: string; content: string }[]) => {
    const chunks: Uint8Array[] = [];
    const central: Uint8Array[] = [];
    let offset = 0;
    for (const file of files) {
        const name = encoder.encode(file.name);
        const data = encoder.encode(file.content);
        const crc = crc32(data);
        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true);
        local.setUint16(4, 20, true);
        local.setUint16(6, 0x0800, true);
        local.setUint16(8, 0, true);
        local.setUint16(10, 0, true);
        local.setUint16(12, 0x21, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, data.length, true);
        local.setUint32(22, data.length, true);
        local.setUint16(26, name.length, true);
        local.setUint16(28, 0, true);
        chunks.push(new Uint8Array(local.buffer), name, data);

        const entry = new DataView(new ArrayBuffer(46));
        entry.setUint32(0, 0x02014b50, true);
        entry.setUint16(4, 20, true);
        entry.setUint16(6, 20, true);
        entry.setUint16(8, 0x0800, true);
        entry.setUint16(10, 0, true);
        entry.setUint16(12, 0, true);
        entry.setUint16(14, 0x21, true);
        entry.setUint32(16, crc, true);
        entry.setUint32(20, data.length, true);
        entry.setUint32(24, data.length, true);
        entry.setUint16(28, name.length, true);
        entry.setUint32(42, offset, true);
        central.push(new Uint8Array(entry.buffer), name);
        offset += 30 + name.length + data.length;
    }
    const centralSize = central.reduce((sum, part) => sum + part.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
};

/* ------------------------------- XLSX write ------------------------------- */

const xml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

const columnName = (index: number) => {
    let name = "";
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
};

const sheetXml = (sheet: Sheet) => {
    const all = [sheet.headers, ...sheet.rows];
    const widths = sheet.headers.map((_, col) => Math.min(48, Math.max(10, ...all.map(row => String(row[col] ?? "").length + 2))));
    const rowsXml = all.map((row, r) => `<row r="${r + 1}">${row.map((value, c) => {
        const ref = `${columnName(c)}${r + 1}`;
        const style = r === 0 ? ' s="1"' : "";
        if (value === null || value === undefined || value === "") return `<c r="${ref}"${style}/>`;
        if (typeof value === "number" && Number.isFinite(value)) return `<c r="${ref}"${style}><v>${value}</v></c>`;
        return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${xml(String(value))}</t></is></c>`;
    }).join("")}</row>`).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData>${rowsXml}</sheetData></worksheet>`;
};

export const exportXlsx = (filename: string, sheet: Sheet, sheetName = "Sheet1") => {
    const safeName = xml(sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1");
    triggerDownload(zip([
        { name: "[Content_Types].xml", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
        { name: "_rels/.rels", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
        { name: "xl/workbook.xml", content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${safeName}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
        { name: "xl/_rels/workbook.xml.rels", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
        { name: "xl/styles.xml", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFE9F43"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>' },
        { name: "xl/worksheets/sheet1.xml", content: sheetXml(sheet) },
    ]), `${filename}.xlsx`);
};

/* ------------------------------- XLSX read -------------------------------- */

const inflate = async (data: Uint8Array) => {
    const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
};

const unzip = async (buffer: ArrayBuffer) => {
    const view = new DataView(buffer);
    let end = buffer.byteLength - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error("This file is not a valid .xlsx workbook.");
    const count = view.getUint16(end + 10, true);
    let pointer = view.getUint32(end + 16, true);
    const decoder = new TextDecoder();
    const files: Record<string, string> = {};
    for (let i = 0; i < count; i++) {
        const method = view.getUint16(pointer + 10, true);
        const size = view.getUint32(pointer + 20, true);
        const nameLength = view.getUint16(pointer + 28, true);
        const extraLength = view.getUint16(pointer + 30, true);
        const commentLength = view.getUint16(pointer + 32, true);
        const localOffset = view.getUint32(pointer + 42, true);
        const name = decoder.decode(new Uint8Array(buffer, pointer + 46, nameLength));
        pointer += 46 + nameLength + extraLength + commentLength;
        if (!/^xl\/(sharedStrings|workbook|worksheets\/sheet\d+)\.xml$|^xl\/_rels\/workbook\.xml\.rels$/.test(name)) continue;
        const start = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
        const raw = new Uint8Array(buffer, start, size);
        files[name] = decoder.decode(method === 0 ? raw : await inflate(raw));
    }
    return files;
};

const columnIndex = (ref: string) => {
    const letters = ref.replace(/\d+/g, "");
    let index = 0;
    for (const char of letters) index = index * 26 + char.charCodeAt(0) - 64;
    return index - 1;
};

const excelDate = (serial: number) => new Date(Math.round((serial - 25569) * 86400000)).toISOString().slice(0, 10);

const readXlsx = async (buffer: ArrayBuffer): Promise<string[][]> => {
    const files = await unzip(buffer);
    const parser = new DOMParser();
    const shared = files["xl/sharedStrings.xml"]
        ? Array.from(parser.parseFromString(files["xl/sharedStrings.xml"], "application/xml").getElementsByTagName("si")).map(si => Array.from(si.getElementsByTagName("t")).map(t => t.textContent || "").join(""))
        : [];
    let sheetPath = Object.keys(files).filter(name => name.startsWith("xl/worksheets/")).sort()[0];
    if (files["xl/workbook.xml"] && files["xl/_rels/workbook.xml.rels"]) {
        const first = parser.parseFromString(files["xl/workbook.xml"], "application/xml").getElementsByTagName("sheet")[0];
        const relId = first?.getAttribute("r:id");
        const rel = Array.from(parser.parseFromString(files["xl/_rels/workbook.xml.rels"], "application/xml").getElementsByTagName("Relationship")).find(item => item.getAttribute("Id") === relId);
        const target = rel?.getAttribute("Target")?.replace(/^\/?(xl\/)?/, "");
        if (target && files[`xl/${target}`]) sheetPath = `xl/${target}`;
    }
    if (!sheetPath) throw new Error("No worksheet was found in this workbook.");
    const doc = parser.parseFromString(files[sheetPath], "application/xml");
    const rows: string[][] = [];
    let headers: string[] = [];
    Array.from(doc.getElementsByTagName("row")).forEach(rowNode => {
        const row: string[] = [];
        Array.from(rowNode.getElementsByTagName("c")).forEach(cell => {
            const type = cell.getAttribute("t");
            const raw = cell.getElementsByTagName("v")[0]?.textContent ?? "";
            const col = columnIndex(cell.getAttribute("r") || "A");
            let value = raw;
            if (type === "s") value = shared[Number(raw)] ?? "";
            else if (type === "inlineStr") value = Array.from(cell.getElementsByTagName("t")).map(t => t.textContent || "").join("");
            else if (type === "b") value = raw === "1" ? "TRUE" : "FALSE";
            else if (raw !== "" && /date/i.test(headers[col] || "") && /^\d{4,5}(\.\d+)?$/.test(raw)) value = excelDate(Number(raw));
            row[col] = value;
        });
        const filled = Array.from(row, cell => cell ?? "");
        if (!rows.length) headers = filled;
        rows.push(filled);
    });
    return rows.filter(cells => cells.some(cell => String(cell).trim() !== ""));
};

/** Reads a .csv or .xlsx file into header-keyed rows. */
export const readSpreadsheet = async (file: File): Promise<{ headers: string[]; rows: ParsedRow[] }> => {
    const matrix = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseCsv(await file.text());
    if (!matrix.length) throw new Error("The file is empty.");
    const headers = matrix[0].map(header => String(header).trim());
    const rows = matrix.slice(1).map(cells => Object.fromEntries(headers.map((header, i) => [header, String(cells[i] ?? "").trim()])));
    return { headers, rows };
};

/* ------------------------------- Print / PDF ------------------------------ */

const escapeHtml = (value: Cell) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Prints arbitrary HTML in a hidden frame; the browser dialog offers "Save as PDF". */
export const printHtml = (title: string, body: string, landscape = false) => {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
        @page{size:A4 ${landscape ? "landscape" : "portrait"};margin:14mm}
        *{box-sizing:border-box}body{font:11px/1.45 Inter,Segoe UI,Arial,sans-serif;color:#1b2850;margin:0}
        .print-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #fe9f43;padding-bottom:10px;margin-bottom:14px}
        .print-head h1{font-size:18px;margin:0 0 3px}.print-head p{margin:0;color:#637381}
        .print-meta{text-align:right;color:#637381;font-size:10px}
        table{width:100%;border-collapse:collapse;margin-bottom:14px}th{background:#f7f8f9;text-align:left;font-weight:600}
        th,td{border:1px solid #e3e7eb;padding:6px 8px;vertical-align:top}tr{page-break-inside:avoid}
        .kpis{display:flex;gap:8px;margin-bottom:14px}.kpis div{flex:1;border:1px solid #e3e7eb;border-radius:6px;padding:8px}.kpis small{display:block;color:#637381}.kpis b{font-size:15px}
        .page-break{page-break-after:always}
    </style></head><body>${body}</body></html>`);
    doc.close();
    const run = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); setTimeout(() => frame.remove(), 1500); };
    if (doc.readyState === "complete") setTimeout(run, 150); else frame.onload = run;
};

export const printHeader = (title: string, subtitle = "") => `<div class="print-head"><div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div><div class="print-meta"><b>School Management System</b><br/>Generated ${new Date().toLocaleString()}</div></div>`;

export const printTableHtml = (sheet: Sheet) => `<table><thead><tr>${sheet.headers.map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${sheet.rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

export const printSheet = (title: string, sheet: Sheet, subtitle = "", kpis: { label: string; value: Cell }[] = []) => printHtml(title,
    printHeader(title, subtitle || `${sheet.rows.length} record${sheet.rows.length === 1 ? "" : "s"}`) +
    (kpis.length ? `<div class="kpis">${kpis.map(k => `<div><small>${escapeHtml(k.label)}</small><b>${escapeHtml(k.value)}</b></div>`).join("")}</div>` : "") +
    printTableHtml(sheet), sheet.headers.length > 7);

export type ExportFormat = "xlsx" | "csv" | "pdf";

export const exportSheet = (format: ExportFormat, title: string, sheet: Sheet, subtitle?: string) => {
    const filename = fileStamp(title);
    if (format === "xlsx") exportXlsx(filename, sheet, title);
    else if (format === "csv") exportCsv(filename, sheet);
    else printSheet(title, sheet, subtitle);
};
