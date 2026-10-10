import { ParsedRow } from "./types";
import { parseCsv } from "./csv";
import { unzip } from "./zip";

/* ------------------------------- XLSX read -------------------------------- */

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
    let matrix = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseCsv(await file.text());
    if (!matrix.length) throw new Error("The file is empty.");
    // System exports use a merged title in row 1 and column headings in row 2.
    if (matrix.length > 1 && matrix[0].filter(cell => String(cell).trim()).length === 1 && matrix[1].filter(cell => String(cell).trim()).length > 1) matrix = matrix.slice(1);
    const headers = matrix[0].map(header => String(header).trim());
    const rows = matrix.slice(1).map(cells => Object.fromEntries(headers.map((header, i) => [header, String(cells[i] ?? "").trim()])));
    return { headers, rows };
};
