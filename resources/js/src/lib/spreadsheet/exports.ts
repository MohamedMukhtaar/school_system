// Public export / print entry points: each one asks for a name first, then writes the file or prints.

import { Cell, Sheet } from "./types";
import { writeCsv } from "./csv";
import { writeXlsx } from "./xlsxWrite";
import { writePdf } from "./pdf";
import { escapeHtml, openPrint, printHeader, sheetPrint } from "./print";
import { askExportName, safeFileName } from "./exportName";

const readable = (filename: string) => filename.replace(/-\d{4}-\d{2}-\d{2}$/, "").replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());

export const exportCsv = async (filename: string, sheet: Sheet) => {
    const name = await askExportName(readable(filename), "csv");
    if (name) writeCsv(safeFileName(name), sheet);
};

export const exportXlsx = async (filename: string, sheet: Sheet, sheetName = "Sheet1") => {
    const name = await askExportName(sheetName !== "Sheet1" ? sheetName : readable(filename), "xlsx");
    if (name) writeXlsx(safeFileName(name), sheet, name);
};

export const exportPdf = async (_filename: string, title: string, sheet: Sheet, subtitle = "") => {
    const name = await askExportName(title, "pdf");
    if (name) writePdf(safeFileName(name), name, sheet, subtitle);
};

export const printSheet = async (title: string, sheet: Sheet, subtitle = "", kpis: { label: string; value: Cell }[] = []) => {
    const name = await askExportName(title, "print");
    if (name) sheetPrint(name, sheet, subtitle, kpis);
};

/** Prints arbitrary HTML; the chosen name becomes the page title and replaces the header title. */
export const printHtml = async (title: string, body: string, landscape = false) => {
    const name = await askExportName(title, "print");
    if (!name) return;
    const replaced = body.replace(/(<div class="print-head"><div><h1>)[\s\S]*?(<\/h1>)/, `$1${escapeHtml(name)}$2`);
    openPrint(name, replaced.includes("print-head") ? replaced : printHeader(name) + body, landscape);
};

export type ExportFormat = "xlsx" | "pdf" | "print";

export const exportSheet = async (format: ExportFormat, title: string, sheet: Sheet, subtitle?: string) => {
    const name = await askExportName(title, format);
    if (!name) return;
    if (format === "xlsx") writeXlsx(safeFileName(name), sheet, name);
    else if (format === "pdf") writePdf(safeFileName(name), name, sheet, subtitle);
    else sheetPrint(name, sheet, subtitle);
};
