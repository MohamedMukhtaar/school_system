import { Cell, Sheet } from "./types";
import { triggerDownload } from "./download";

/* ---------------------------------- PDF ----------------------------------- */

const PDF_REPLACEMENTS: Record<string, string> = { "–": "-", "—": "-", "·": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "…": "...", "→": "->", "▲": "+", "▼": "-" };
// Standard PDF fonts cover Latin-1 only: map common punctuation, replace anything else with "?"
const pdfText = (value: Cell) => String(value ?? "").replace(/[^\x20-\x7e\xa0-\xff]/g, c => PDF_REPLACEMENTS[c] ?? "?").replace(/[\\()]/g, "\\$&");

/** Builds and downloads a paginated table as a PDF file (no dependencies, Helvetica, A4). */
export const writePdf = (filename: string, title: string, sheet: Sheet, subtitle = "") => {
    const landscape = sheet.headers.length > 6;
    const W = landscape ? 842 : 595, H = landscape ? 595 : 842, M = 36, rowH = 19, size = sheet.headers.length > 10 ? 8 : 9;
    const usable = W - M * 2;
    const weights = sheet.headers.map((h, c) => Math.min(34, Math.max(6, h.length + 2, ...sheet.rows.slice(0, 300).map(r => String(r[c] ?? "").length))));
    const total = weights.reduce((a, b) => a + b, 0);
    const widths = weights.map(w => w / total * usable);
    const firstTop = H - M - 46, otherTop = H - M - 6, bottom = M + 18;
    const perFirst = Math.max(1, Math.floor((firstTop - bottom) / rowH) - 1), perOther = Math.max(1, Math.floor((otherTop - bottom) / rowH) - 1);
    const pages: Cell[][][] = [sheet.rows.slice(0, perFirst)];
    for (let i = perFirst; i < sheet.rows.length; i += perOther) pages.push(sheet.rows.slice(i, i + perOther));
    const generated = new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
    const schoolName = document.querySelector<HTMLImageElement>(".organization-logo")?.alt || document.title || "School";
    const username = document.querySelector<HTMLElement>(".header-profile")?.title
        || document.querySelector<HTMLImageElement>(".header-profile img")?.alt
        || "User";
    const rightX = (value: string, fontSize = 8) => Math.max(M, W - M - value.length * fontSize * 0.5);

    const cell = (text: Cell, x: number, y: number, w: number, font: string, colour: string) =>
        `q ${x.toFixed(1)} ${y.toFixed(1)} ${(w - 4).toFixed(1)} ${rowH} re W n BT /${font} ${size} Tf ${colour} rg ${(x + 4).toFixed(1)} ${(y + 6).toFixed(1)} Td (${pdfText(text)}) Tj ET Q\n`;
    const streams = pages.map((rows, index) => {
        let out = "";
        let y = index === 0 ? firstTop : otherTop;
        if (index === 0) {
            out += `BT /F2 15 Tf 0.13 0.17 0.21 rg ${M} ${H - M - 12} Td (${pdfText(title)}) Tj ET\n`;
            out += `BT /F1 9 Tf 0.39 0.42 0.45 rg ${M} ${H - M - 27} Td (${pdfText(subtitle || `${sheet.rows.length} records`)}) Tj ET\n`;
            out += `BT /F2 8 Tf 0.13 0.17 0.21 rg ${rightX(schoolName)} ${H - M - 9} Td (${pdfText(schoolName)}) Tj ET\n`;
            out += `BT /F1 8 Tf 0.39 0.42 0.45 rg ${rightX(`By ${username}`)} ${H - M - 21} Td (${pdfText(`By ${username}`)}) Tj ET\n`;
            out += `0.996 0.624 0.263 RG 1.5 w ${M} ${H - M - 34} m ${W - M} ${H - M - 34} l S\n`;
        }
        y -= rowH;
        out += `0.953 0.957 0.965 rg ${M} ${y} ${usable} ${rowH} re f\n`;
        let x = M;
        sheet.headers.forEach((h, c) => { out += cell(h, x, y, widths[c], "F2", "0.13 0.17 0.21"); x += widths[c]; });
        rows.forEach(row => {
            y -= rowH;
            x = M;
            const breakRow = /\bbreak\b/i.test(String(row[0] ?? ""));
            if (breakRow) out += `0.996 0.945 0.863 rg ${M} ${y} ${usable} ${rowH} re f\n`;
            sheet.headers.forEach((_, c) => { out += cell(row[c], x, y, widths[c], breakRow ? "F2" : "F1", breakRow ? "0.54 0.29 0.03" : "0.26 0.29 0.33"); x += widths[c]; });
            out += `0.9 0.918 0.929 RG 0.5 w ${M} ${y} m ${W - M} ${y} l S\n`;
        });
        out += `BT /F1 8 Tf 0.55 0.58 0.62 rg ${M} ${M} Td (${pdfText(`Generated ${generated}`)}) Tj ET\n`;
        out += `BT /F1 8 Tf 0.55 0.58 0.62 rg ${W - M - 60} ${M} Td (Page ${index + 1} of ${pages.length}) Tj ET\n`;
        return out;
    });

    const objects: string[] = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        `<< /Type /Pages /Kids [${streams.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] /Count ${streams.length} >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    ];
    streams.forEach((stream, i) => {
        objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
        objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    });
    let pdf = "%PDF-1.4\n";
    const offsets = objects.map((body, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    // every character is Latin-1 here, so one char is one byte and the offsets above are exact
    triggerDownload(new Blob([Uint8Array.from(pdf, c => c.charCodeAt(0) & 0xff)], { type: "application/pdf" }), `${filename}.pdf`);
};
