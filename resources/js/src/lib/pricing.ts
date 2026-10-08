/* Pricing Engine: discount & scholarship rules, student discounts and tax.
   Fee Collection uses priceFor() so a cashier cannot charge more than the authorized price,
   and only users with the "manage pricing" permission can give a student a discount. */
import { useSyncExternalStore } from "react";
import { ACADEMIC_YEAR, db as schoolDb } from "./schoolData";
import { apiError, onSettings, readSetting, saveSetting } from "./remote";
import { awards as awardStore, schemes as schemeStore, taxes as taxStore } from "./remoteCollections";

export const SCHEME_TYPES = ["Percentage Discount", "Fixed Discount", "Full Scholarship", "Partial Scholarship", "Sibling Discount", "Staff Child Discount"] as const;
export type SchemeType = (typeof SCHEME_TYPES)[number];
export type ValueMode = "Percentage" | "Fixed";
export type Status = "Active" | "Inactive";

export type Scheme = { id: string; name: string; type: SchemeType; mode: ValueMode; value: number; appliesTo: string[]; status: Status };
export type Award = {
    id: string; studentId: string; schemeId: string; type: SchemeType; mode: ValueMode; value: number; appliesTo: string[];
    startDate: string; endDate: string; linkedStaffId: string; note: string;
    status: "Active" | "Ended"; assignedBy: string; assignedAt: string; endedBy?: string; endedAt?: string;
};
export type TaxRule = { id: string; name: string; rate: number; appliesTo: string[]; mode: "Exclusive" | "Inclusive"; status: Status };
export type Policy = { allowStacking: boolean; maxCombinedPercent: number };
export type PricingState = { schemes: Scheme[]; awards: Award[]; taxes: TaxRule[]; policy: Policy };

export const describeValue = (mode: ValueMode, value: number) => mode === "Fixed" ? `$ ${value.toFixed(2)}` : `${value}%`;

const KEY = "school-pricing-engine:v2";
const seed = (): PricingState => ({
    schemes: [
        { id: "SCH-001", name: "Early Payment Discount", type: "Percentage Discount", mode: "Percentage", value: 5, appliesTo: ["Tuition Fee"], status: "Active" },
        { id: "SCH-002", name: "Hardship Reduction", type: "Fixed Discount", mode: "Fixed", value: 10, appliesTo: ["Tuition Fee"], status: "Active" },
        { id: "SCH-003", name: "Merit Full Scholarship", type: "Full Scholarship", mode: "Percentage", value: 100, appliesTo: [], status: "Active" },
        { id: "SCH-004", name: "Merit Partial Scholarship", type: "Partial Scholarship", mode: "Percentage", value: 50, appliesTo: ["Tuition Fee"], status: "Active" },
        { id: "SCH-005", name: "Sibling Discount", type: "Sibling Discount", mode: "Percentage", value: 10, appliesTo: ["Tuition Fee"], status: "Active" },
        { id: "SCH-006", name: "Staff Child Discount", type: "Staff Child Discount", mode: "Percentage", value: 50, appliesTo: ["Tuition Fee"], status: "Active" },
    ],
    awards: [],
    taxes: [],
    policy: { allowStacking: false, maxCombinedPercent: 100 },
});

/* ---------------- small shared store so every screen (and Fee Collection) sees the same data ---------------- */
/* Discount & scholarship rules, tax and the discount limits are saved in the database;
   the student discounts (awards) are saved in the database too. */
const DEFAULT_POLICY: Policy = { allowStacking: false, maxCombinedPercent: 100 };
let cache: PricingState | null = null;
let combined: { key: unknown[]; value: PricingState } | null = null;
const listeners = new Set<() => void>();
export const readPricing = (): PricingState => {
    const local = readLocal();
    const parts = [local, schemeStore.peek(), taxStore.peek(), readSetting<Policy | null>("pricing.policy", null), awardStore.peek()];
    if (combined && combined.key.every((part, i) => part === parts[i])) return combined.value;
    combined = { key: parts, value: { ...local, schemes: parts[1] as unknown as Scheme[], taxes: parts[2] as unknown as TaxRule[], policy: { ...DEFAULT_POLICY, ...(parts[3] as Policy | null || {}) }, awards: parts[4] as unknown as Award[] } };
    return combined.value;
};
// everything comes from the database; this empty base only gives the combined state its shape
const EMPTY: PricingState = { schemes: [], awards: [], taxes: [], policy: DEFAULT_POLICY };
const readLocal = (): PricingState => cache ?? (cache = EMPTY);
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const offSchemes = schemeStore.subscribe(listener), offTaxes = taxStore.subscribe(listener), offAwards = awardStore.subscribe(listener), offSettings = onSettings(listener);
    return () => { listeners.delete(listener); offSchemes(); offTaxes(); offAwards(); offSettings(); };
};
export const usePricing = () => useSyncExternalStore(subscribe, readPricing);

const stamp = () => new Date().toISOString();
const today = () => stamp().slice(0, 10);
const nextId = (prefix: string, rows: { id: string }[], size = 4) => `${prefix}-${String(rows.reduce((max, row) => Math.max(max, Number(row.id.split("-").pop()) || 0), 0) + 1).padStart(size, "0")}`;
const round = (value: number) => Math.round(value * 100) / 100;

/* ---------------------------------------------------------------- lookups */
export const studentOf = (id: string) => schoolDb.students.find(s => s.id === id);
export const levelOf = (studentId: string) => { const s = studentOf(studentId); return schoolDb.classes.find(c => c.id === s?.classId)?.level || ""; };
export const feeItemsFor = (studentId: string) => {
    const level = levelOf(studentId);
    const items = schoolDb.feeStructure.filter(f => f.level === level && f.status !== "Inactive");
    const current = items.filter(f => f.academicYear === ACADEMIC_YEAR);
    return (current.length ? current : items).map(f => ({ name: String(f.name), amount: Number(f.amount) || 0, frequency: String(f.frequency || "") }));
};
export const feeNames = () => [...new Set(schoolDb.feeStructure.map(f => String(f.name)))];
const normalPhone = (value: unknown) => String(value || "").replace(/\D/g, "").slice(-9);
/** Siblings share the same parent record (older data without a parent falls back to the guardian phone). */
export const siblingsOf = (studentId: string) => {
    const s = studentOf(studentId);
    if (!s) return [];
    if (s.parentId) return schoolDb.students.filter(o => o.id !== s.id && o.status === "Active" && o.parentId === s.parentId);
    const phone = normalPhone(s.phone);
    return phone ? schoolDb.students.filter(o => o.id !== s.id && o.status === "Active" && normalPhone(o.phone) === phone) : [];
};
export const employees = () => [
    ...schoolDb.teachers.filter(t => t.status === "Active").map(t => ({ id: t.id, name: t.name, role: `Teacher · ${t.subject}` })),
    ...schoolDb.staff.filter(s => s.status !== "Inactive").map(s => ({ id: String(s.id), name: String(s.name), role: String(s.designation || "Staff") })),
];
const covers = (appliesTo: string[], feeName: string) => !appliesTo.length || appliesTo.includes(feeName);
const inRange = (award: Award, on: string) => award.startDate <= on && (!award.endDate || on <= award.endDate);

/* ---------------------------------------------------------------- pricing */
export type Quote = {
    fee: string; base: number; frequency: string;
    discounts: { award: Award; amount: number }[]; discount: number; net: number; tax: number; total: number;
};

/** Authorized price of one fee item for one student on a date (one billing period). */
export function priceFor(studentId: string, feeName: string, on = today(), state = readPricing()): Quote | null {
    const item = feeItemsFor(studentId).find(f => f.name === feeName);
    if (!item) return null;
    const base = item.amount;
    // an ended discount still applies to the dates it was active
    const awards = state.awards.filter(a => a.studentId === studentId && covers(a.appliesTo, feeName) && inRange(a, on));
    let discounts = awards.map(award => ({ award, amount: award.type === "Full Scholarship" ? base : award.mode === "Fixed" ? Math.min(award.value, base) : base * award.value / 100 }));
    const full = discounts.find(d => d.award.type === "Full Scholarship");
    if (full) discounts = [full];
    else if (!state.policy.allowStacking && discounts.length > 1) discounts = [discounts.reduce((best, d) => d.amount > best.amount ? d : best)];
    const cap = full ? base : base * Math.min(100, state.policy.maxCombinedPercent) / 100;
    const discount = round(Math.min(cap, discounts.reduce((sum, d) => sum + d.amount, 0)));
    const net = round(base - discount);
    const rules = state.taxes.filter(t => t.status === "Active" && covers(t.appliesTo, feeName));
    const exclusive = round(rules.filter(r => r.mode === "Exclusive").reduce((sum, r) => sum + net * r.rate / 100, 0));
    const inclusive = round(rules.filter(r => r.mode === "Inclusive").reduce((sum, r) => sum + (net - net / (1 + r.rate / 100)), 0));
    return { fee: feeName, base, frequency: item.frequency, discounts: discounts.map(d => ({ ...d, amount: round(d.amount) })), discount, net, tax: round(exclusive + inclusive), total: round(net + exclusive) };
}

/* ---------------------------------------------------------------- actions */
export type Actor = { name: string; canAssign: boolean; canConfigure: boolean };
type Result = string | null; // error message, or null on success
const server = async (work: () => Promise<unknown>): Promise<Result> => { try { await work(); return null; } catch (error) { return apiError(error); } };

const checkValue = (type: SchemeType, mode: ValueMode, value: number): Result => {
    if (type === "Full Scholarship") return null;
    if (!(value > 0)) return "Value must be more than zero";
    if (mode === "Percentage" && value > 100) return "Percentage cannot be more than 100";
    if (type === "Partial Scholarship" && mode === "Percentage" && value >= 100) return "Use Full Scholarship for 100%";
    return null;
};

export async function assignDiscount(actor: Actor, input: { studentId: string; schemeId: string; mode?: ValueMode; value?: number; linkedStaffId: string; startDate: string; endDate: string; note: string }): Promise<Result> {
    if (!actor.canAssign) return "You are not allowed to give discounts";
    const state = readPricing();
    const scheme = state.schemes.find(s => s.id === input.schemeId && s.status === "Active");
    if (!scheme) return "Choose an active discount or scholarship";
    if (!studentOf(input.studentId)) return "Choose a student";
    const full = scheme.type === "Full Scholarship";
    const mode: ValueMode = full ? "Percentage" : input.mode || scheme.mode;
    const value = full ? 100 : Number(input.value ?? scheme.value);
    const invalid = checkValue(scheme.type, mode, value);
    if (invalid) return invalid;
    if (scheme.type === "Sibling Discount" && !siblingsOf(input.studentId).length) return "No active brother or sister with the same parent";
    if (scheme.type === "Staff Child Discount" && !employees().some(e => e.id === input.linkedStaffId)) return "Select the parent employee";
    if (!input.startDate) return "Choose the start date";
    if (input.endDate && input.endDate < input.startDate) return "End date must be after the start date";
    const overlap = state.awards.some(a => a.studentId === input.studentId && a.schemeId === scheme.id && (!a.endDate || a.endDate >= input.startDate) && (!input.endDate || input.endDate >= a.startDate));
    if (overlap) return "This student already has this discount for that period";
    const award: Award = { id: "", studentId: input.studentId, schemeId: scheme.id, type: scheme.type, mode, value, appliesTo: scheme.appliesTo, startDate: input.startDate, endDate: input.endDate, linkedStaffId: input.linkedStaffId, note: input.note.trim(), status: "Active", assignedBy: actor.name, assignedAt: stamp() };
    return server(() => awardStore.create(award));
}

/** Stops a discount from today; earlier periods keep the price that applied then. */
export async function endDiscount(actor: Actor, id: string): Promise<Result> {
    if (!actor.canAssign) return "You are not allowed to change discounts";
    const state = readPricing();
    const award = state.awards.find(a => a.id === id);
    if (!award || award.status !== "Active") return "This discount has already ended";
    const end = award.startDate > today() ? award.startDate : today();
    return server(() => awardStore.update({ ...award, status: "Ended", endDate: award.endDate && award.endDate < end ? award.endDate : end }));
}

export async function saveScheme(actor: Actor, scheme: Omit<Scheme, "id"> & { id?: string }): Promise<Result> {
    if (!actor.canConfigure) return "You are not allowed to change discount rules";
    const state = readPricing();
    const name = scheme.name.trim();
    if (!name) return "Name is required";
    if (state.schemes.some(s => s.id !== scheme.id && s.name.toLowerCase() === name.toLowerCase())) return "A discount with this name already exists";
    const full = scheme.type === "Full Scholarship";
    const saved: Scheme = { ...scheme, name, id: scheme.id || "", mode: full ? "Percentage" : scheme.mode, value: full ? 100 : Number(scheme.value) };
    const invalid = checkValue(saved.type, saved.mode, saved.value);
    if (invalid) return invalid;
    return server(() => scheme.id ? schemeStore.update(saved) : schemeStore.create(saved));
}

export async function saveTax(actor: Actor, rule: Omit<TaxRule, "id"> & { id?: string }): Promise<Result> {
    if (!actor.canConfigure) return "You are not allowed to change tax";
    const state = readPricing();
    const name = rule.name.trim();
    if (!name) return "Tax name is required";
    if (!(rule.rate >= 0 && rule.rate <= 100)) return "Rate must be between 0 and 100";
    if (state.taxes.some(t => t.id !== rule.id && t.name.toLowerCase() === name.toLowerCase())) return "A tax with this name already exists";
    const saved: TaxRule = { ...rule, name, id: rule.id || "" };
    return server(() => rule.id ? taxStore.update(saved) : taxStore.create(saved));
}

export async function savePolicy(actor: Actor, policy: Policy): Promise<Result> {
    if (!actor.canConfigure) return "You are not allowed to change discount limits";
    if (!(policy.maxCombinedPercent > 0 && policy.maxCombinedPercent <= 100)) return "Maximum combined discount must be between 1% and 100%";
    return await saveSetting("pricing.policy", policy) ? null : "The discount limits were not saved";
}
