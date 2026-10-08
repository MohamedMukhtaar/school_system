/* Reference numbers for every record, generated from Settings → Numbering & References.
   Nobody types a code: the system builds it from the prefix, format and padding set there. */

export type RefKind = "Student" | "Employee" | "Admission" | "Payment" | "Receipt" | "Expense" | "Payroll" | "Exam" | "Charge" | "Certificate";
export type RefFormat = "Year + Sequence" | "Sequence Only" | "Year + Month" | "Year + Month + Sequence";
type Rule = { prefix: string; format: RefFormat; padding: number; enabled: boolean };

/** Defaults match the numbers the existing records already use. */
export const DEFAULT_RULES: Record<RefKind, { prefix: string; format: RefFormat; padding: number }> = {
    Student: { prefix: "STU", format: "Year + Sequence", padding: 3 },
    Employee: { prefix: "EMP", format: "Year + Sequence", padding: 4 },
    Admission: { prefix: "ADM", format: "Year + Sequence", padding: 4 },
    Payment: { prefix: "EPY", format: "Sequence Only", padding: 4 },
    Receipt: { prefix: "RCPT", format: "Sequence Only", padding: 4 },
    Expense: { prefix: "EXP", format: "Sequence Only", padding: 4 },
    Payroll: { prefix: "PAY", format: "Year + Month + Sequence", padding: 3 },
    Exam: { prefix: "EXM", format: "Year + Sequence", padding: 3 },
    Charge: { prefix: "INV", format: "Year + Sequence", padding: 4 },
    Certificate: { prefix: "CERT", format: "Year + Sequence", padding: 4 },
};

import { readSetting } from "./remote";

function rules(): { rules: Record<RefKind, Rule>; resetYearly: boolean } {
    const out = Object.fromEntries(Object.entries(DEFAULT_RULES).map(([k, v]) => [k, { ...v, enabled: true }])) as Record<RefKind, Rule>;
    let resetYearly = true;
    try {
        const saved = readSetting<unknown>("numbering", null) as { rows?: string[][]; enabled?: Record<string, boolean>; options?: { reset?: boolean } } | null;
        saved?.rows?.forEach(([name, prefix, format, padding]) => {
            if (!(name in out)) return;
            const kind = name as RefKind;
            out[kind] = { prefix: prefix || out[kind].prefix, format: (format as RefFormat) || out[kind].format, padding: Math.max(2, Math.min(8, Number(padding) || out[kind].padding)), enabled: saved.enabled?.[name] !== false };
        });
        if (saved?.options?.reset === false) resetYearly = false;
    } catch { /* fall back to defaults */ }
    return { rules: out, resetYearly };
}

/** Next free reference for a kind, given the ids already used. `on` decides the year/month in the number. */
export function generateRef(kind: RefKind, existing: Iterable<string>, on: string = new Date().toISOString().slice(0, 10)): string {
    const { rules: all, resetYearly } = rules();
    // a disabled kind still needs unique ids, so it falls back to its default rule
    const rule = all[kind].enabled ? all[kind] : { ...DEFAULT_RULES[kind], enabled: true };
    const year = (on || "").slice(0, 4) || String(new Date().getFullYear());
    const month = (on || "").slice(5, 7) || String(new Date().getMonth() + 1).padStart(2, "0");
    const stem = rule.format === "Sequence Only" ? `${rule.prefix}-`
        : rule.format === "Year + Sequence" ? `${rule.prefix}-${year}-`
            : `${rule.prefix}-${year}-${month}-`; // month formats always end with a sequence so every number is unique
    // with yearly reset the count restarts each year; otherwise it continues across years
    const family = rule.format === "Sequence Only" || resetYearly ? stem : `${rule.prefix}-`;
    let max = 0;
    for (const id of existing) {
        if (!id.startsWith(family)) continue;
        const n = Number(id.slice(id.lastIndexOf("-") + 1));
        if (Number.isFinite(n)) max = Math.max(max, n);
    }
    return `${stem}${String(max + 1).padStart(rule.padding, "0")}`;
}

/** Short code from a name: "Grade 6" → "G6", "Islamic Studies" → "IS". Adds a number if the code is taken. */
export function codeFromName(name: string, taken: Iterable<string>): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    const letters = words.filter(w => !/^\d+$/.test(w)).map(w => w[0]).join("").toUpperCase();
    const digits = words.filter(w => /^\d+$/.test(w)).join("");
    const base = (letters + digits) || "X";
    const used = new Set([...taken].map(t => t.toUpperCase()));
    if (!used.has(base)) return base;
    let i = 2;
    while (used.has(`${base}${i}`)) i++;
    return `${base}${i}`;
}

/** Subject code: first three letters plus the next free number from 101, e.g. "MAT109". */
export function subjectCode(name: string, taken: Iterable<string>): string {
    const stem = (name.replace(/[^A-Za-z]/g, "").slice(0, 3) || "SUB").toUpperCase();
    const used = new Set([...taken].map(t => t.toUpperCase()));
    const numbers = [...used].map(c => Number(c.replace(/^\D+/, ""))).filter(Number.isFinite);
    let n = Math.max(100, ...numbers) + 1;
    while (used.has(`${stem}${n}`)) n++;
    return `${stem}${n}`;
}
