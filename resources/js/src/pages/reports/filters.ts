import { FilterKey, Ctx } from "./types";

export const EMPTY_FILTERS: Record<FilterKey, string> = {
    class: "",
    level: "",
    gender: "",
    exam: "",
    status: "",
    subject: "",
    from: "",
    to: "",
    employee: "",
    account: "",
    charge: "",
    student: "",
    scope: "",
    rank: "",
    limit: "",
};
export const DATE_KEYS: FilterKey[] = ["from", "to"];
export const FILTER_LABELS: Record<FilterKey, string> = {
    class: "Class",
    level: "Level",
    gender: "Gender",
    exam: "Exam",
    status: "Status",
    subject: "Subject",
    from: "From Date",
    to: "To Date",
    employee: "Employee",
    account: "Account",
    charge: "Expense Category",
    student: "Student",
    scope: "Ranking Scope",
    rank: "Top / Last",
    limit: "How Many",
};
/** Filters that have a sensible default instead of "all". */
export const DEFAULT_LABELS: Partial<Record<FilterKey, string>> = {
    scope: "Whole school",
    rank: "Top (best first)",
    limit: "10",
};

/** Dropdown choices for every report filter. */
export function filterOptions(ctx: Ctx): Record<FilterKey, { value: string; label: string }[]> {
    return {
        class: ctx.classes.map(c => ({ value: c.id, label: c.name })),
        gender: ["Male", "Female"].map(g => ({ value: g, label: g })),
        exam: ctx.exams.map(e => ({ value: e.id, label: e.name })),
        status: ["Active", "Inactive"].map(s => ({ value: s, label: s })),
        subject: ctx.subjects.map(s => ({ value: s, label: s })),
        level: [...new Set(ctx.classes.map(c => c.level))].map(l => ({ value: l, label: l })),
        employee: ctx.employees.map(e => ({ value: e.id, label: `${e.name} (${e.id})` })),
        account: ctx.accountNames.map(a => ({ value: a, label: a })),
        charge: ctx.expenseCharges.map(c => ({ value: String(c.id), label: String(c.name) })),
        student: [...ctx.students]
            .filter(s => s.status === "Active")
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(s => ({ value: s.id, label: `${s.name} – ${ctx.className(s.classId)} (${s.id})` })),
        scope: [{ value: "Each class", label: "Each class (separately)" }],
        rank: [{ value: "Bottom", label: "Last (lowest first)" }],
        limit: ["3", "5", "20", "All"].map(v => ({ value: v, label: v })),
        from: [],
        to: [],
    };
}
