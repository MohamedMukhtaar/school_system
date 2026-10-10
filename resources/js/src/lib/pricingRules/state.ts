/* ---------------- small shared store so every screen (and Fee Collection) sees the same data ---------------- */
/* Discount & scholarship rules, tax and the discount limits are saved in the database;
   the student discounts (awards) are saved in the database too. */
import { useSyncExternalStore } from "react";
import { onSettings, readSetting } from "../remoteStore/settings";
import { awards as awardStore, schemes as schemeStore, taxes as taxStore } from "../remoteCollections";
import { DEFAULT_POLICY, EMPTY } from "./defaults";
import type { Award, Policy, PricingState, Scheme, TaxRule } from "./types";

let cache: PricingState | null = null;
let combined: { key: unknown[]; value: PricingState } | null = null;
const listeners = new Set<() => void>();

const readLocal = (): PricingState => cache ?? (cache = EMPTY);

export const readPricing = (): PricingState => {
    const local = readLocal();
    const parts = [local, schemeStore.peek(), taxStore.peek(), readSetting<Policy | null>("pricing.policy", null), awardStore.peek()];
    if (combined && combined.key.every((part, i) => part === parts[i])) return combined.value;
    combined = {
        key: parts,
        value: {
            ...local,
            schemes: parts[1] as unknown as Scheme[],
            taxes: parts[2] as unknown as TaxRule[],
            policy: { ...DEFAULT_POLICY, ...(parts[3] as Policy | null || {}) },
            awards: parts[4] as unknown as Award[],
        },
    };
    return combined.value;
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const offSchemes = schemeStore.subscribe(listener);
    const offTaxes = taxStore.subscribe(listener);
    const offAwards = awardStore.subscribe(listener);
    const offSettings = onSettings(listener);
    return () => { listeners.delete(listener); offSchemes(); offTaxes(); offAwards(); offSettings(); };
};

export const usePricing = () => useSyncExternalStore(subscribe, readPricing);
