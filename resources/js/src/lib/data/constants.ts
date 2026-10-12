/** The current academic year ("2026/27"): set from Academic Years (the one marked current) when they load. */
export let ACADEMIC_YEAR = "2026/27";
export const setCurrentAcademicYear = (label: string) => { if (label) ACADEMIC_YEAR = label; };
export const TERMS = ["Term 1", "Term 2", "Term 3"];
export const BILLED_MONTHS = 4;
export const DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"];
type PeriodDefinition = { number: number; label: string; time: string; shift?: string; isBreak?: boolean };
export const PERIODS: PeriodDefinition[] = [
    { number: 1, label: "Period 1", time: "07:30 – 08:15" },
    { number: 2, label: "Period 2", time: "08:15 – 09:00" },
    { number: 3, label: "Period 3", time: "09:00 – 09:45" },
    { number: 4, label: "Break", time: "09:45 – 10:05", isBreak: true },
    { number: 5, label: "Period 4", time: "10:05 – 10:50" },
    { number: 6, label: "Period 5", time: "10:50 – 11:35" },
    { number: 7, label: "Period 6", time: "11:35 – 12:20" },
];
export const TEACHABLE_PERIODS = PERIODS.map((p, index) => ({ ...p, index })).filter(p => !p.isBreak);
export const setPeriods = (rows: { number?: unknown; name?: unknown; startTime?: unknown; endTime?: unknown; type?: unknown; shift?: unknown }[]) => {
    if (!rows.length) return;
    PERIODS.splice(0, PERIODS.length, ...rows.map(row => ({
        number: Number(row.number), label: String(row.name || "Period"), time: `${String(row.startTime || "")} – ${String(row.endTime || "")}`,
        shift: String(row.shift || ""),
        ...(String(row.type).toLowerCase() === "break" ? { isBreak: true } : {}),
    })));
    TEACHABLE_PERIODS.splice(0, TEACHABLE_PERIODS.length, ...PERIODS.map((p, index) => ({ ...p, index })).filter(p => !p.isBreak));
};
/** Default subjects; the live list is the "subjects" collection (see useSubjects). */
export const SUBJECTS = ["Mathematics", "English", "Somali", "Arabic", "Islamic Studies", "Science", "Social Studies", "ICT"];
export const SUBJECT_ROOMS: Record<string, string> = { Science: "Science Lab", ICT: "ICT Lab" };
export const DISTRICTS = ["Hodan", "Wadajir", "Waberi", "Hamar Weyne", "Dharkenley", "Yaqshid", "Karaan", "Howlwadaag"];
