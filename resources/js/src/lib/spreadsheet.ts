// Dependency-free spreadsheet helpers: .xlsx / .csv export and import, and print-to-PDF.
// The .xlsx writer produces a minimal, valid Office Open XML workbook (stored zip entries);
// the reader inflates entries with the browser's native DecompressionStream.
//
// The implementation lives in ./spreadsheet/; this module re-exports its public API.

export type { Cell, Sheet, ParsedRow } from "./spreadsheet/types";
export { fileStamp } from "./spreadsheet/download";
export { parseCsv } from "./spreadsheet/csv";
export { readSpreadsheet } from "./spreadsheet/xlsxRead";
export { printHeader, printTableHtml } from "./spreadsheet/print";
export { safeFileName, askExportName } from "./spreadsheet/exportName";
export type { ExportFormat } from "./spreadsheet/exports";
export { exportCsv, exportXlsx, exportPdf, printSheet, printHtml, exportSheet } from "./spreadsheet/exports";
