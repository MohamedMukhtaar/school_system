/* ---------------------------------------------------------------- actions */
import { apiError } from "../remoteStore/errors";
import { saveSetting } from "../remoteStore/settings";
import { awards as awardStore, schemes as schemeStore, taxes as taxStore } from "../remoteCollections";
import { employees, siblingsOf, studentOf } from "./lookups";
import { readPricing } from "./state";
import type { ActionResult as Result, Actor, Award, Policy, Scheme, SchemeType, TaxRule, ValueMode } from "./types";
import { stamp, today } from "./utils";

const server = async (work: () => Promise<unknown>): Promise<Result> => {
    try { await work(); return null; } catch (error) { return apiError(error); }
};

const checkValue = (type: SchemeType, mode: ValueMode, value: number): Result => {
    if (type === "Full Scholarship") return null;
    if (!(value > 0)) return "Value must be more than zero";
    if (mode === "Percentage" && value > 100) return "Percentage cannot be more than 100";
    if (type === "Partial Scholarship" && mode === "Percentage" && value >= 100) return "Use Full Scholarship for 100%";
    return null;
};

type AssignInput = {
    studentId: string; schemeId: string; mode?: ValueMode; value?: number; linkedStaffId: string;
    startDate: string; endDate: string; note: string;
};

export async function assignDiscount(actor: Actor, input: AssignInput): Promise<Result> {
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
    const overlap = state.awards.some(a => a.studentId === input.studentId && a.schemeId === scheme.id
        && (!a.endDate || a.endDate >= input.startDate) && (!input.endDate || input.endDate >= a.startDate));
    if (overlap) return "This student already has this discount for that period";
    const award: Award = {
        id: "", studentId: input.studentId, schemeId: scheme.id, type: scheme.type, mode, value, appliesTo: scheme.appliesTo,
        startDate: input.startDate, endDate: input.endDate, linkedStaffId: input.linkedStaffId, note: input.note.trim(),
        status: "Active", assignedBy: actor.name, assignedAt: stamp(),
    };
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
