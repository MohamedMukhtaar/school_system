import type { Policy, PricingState } from "./types";

/** Old browser key of the pricing engine (kept for reference; the data now lives in the database). */
export const KEY = "school-pricing-engine:v2";

/** Former demo rules (not used: every rule comes from the database). */
export const seed = (): PricingState => ({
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

export const DEFAULT_POLICY: Policy = { allowStacking: false, maxCombinedPercent: 100 };

// everything comes from the database; this empty base only gives the combined state its shape
export const EMPTY: PricingState = { schemes: [], awards: [], taxes: [], policy: DEFAULT_POLICY };
