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

export type Quote = {
    fee: string; base: number; frequency: string;
    discounts: { award: Award; amount: number }[]; discount: number; net: number; tax: number; total: number;
};

export type Actor = { name: string; canAssign: boolean; canConfigure: boolean };
/** Error message, or null on success. */
export type ActionResult = string | null;

export const describeValue = (mode: ValueMode, value: number) => mode === "Fixed" ? `$ ${value.toFixed(2)}` : `${value}%`;
