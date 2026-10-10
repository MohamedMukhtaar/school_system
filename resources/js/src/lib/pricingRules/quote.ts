/* ---------------------------------------------------------------- pricing */
import { feeItemsFor } from "./lookups";
import { readPricing } from "./state";
import type { Quote } from "./types";
import { covers, inRange, round, today } from "./utils";

/** Authorized price of one fee item for one student on a date (one billing period). */
export function priceFor(studentId: string, feeName: string, on = today(), state = readPricing()): Quote | null {
    const item = feeItemsFor(studentId).find(f => f.name === feeName);
    if (!item) return null;
    const base = item.amount;
    // an ended discount still applies to the dates it was active
    const awards = state.awards.filter(a => a.studentId === studentId && covers(a.appliesTo, feeName) && inRange(a, on));
    let discounts = awards.map(award => ({
        award,
        amount: award.type === "Full Scholarship" ? base : award.mode === "Fixed" ? Math.min(award.value, base) : base * award.value / 100,
    }));
    const full = discounts.find(d => d.award.type === "Full Scholarship");
    if (full) discounts = [full];
    else if (!state.policy.allowStacking && discounts.length > 1) discounts = [discounts.reduce((best, d) => d.amount > best.amount ? d : best)];
    const cap = full ? base : base * Math.min(100, state.policy.maxCombinedPercent) / 100;
    const discount = round(Math.min(cap, discounts.reduce((sum, d) => sum + d.amount, 0)));
    const net = round(base - discount);
    const rules = state.taxes.filter(t => t.status === "Active" && covers(t.appliesTo, feeName));
    const exclusive = round(rules.filter(r => r.mode === "Exclusive").reduce((sum, r) => sum + net * r.rate / 100, 0));
    const inclusive = round(rules.filter(r => r.mode === "Inclusive").reduce((sum, r) => sum + (net - net / (1 + r.rate / 100)), 0));
    return {
        fee: feeName, base, frequency: item.frequency,
        discounts: discounts.map(d => ({ ...d, amount: round(d.amount) })),
        discount, net, tax: round(exclusive + inclusive), total: round(net + exclusive),
    };
}
