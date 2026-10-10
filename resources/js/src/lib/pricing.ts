/* Pricing Engine: discount & scholarship rules, student discounts and tax.
   Fee Collection uses priceFor() so a cashier cannot charge more than the authorized price,
   and only users with the "manage pricing" permission can give a student a discount.
   The implementation lives in lib/pricingRules/; this module re-exports it. */
export { SCHEME_TYPES, describeValue } from "./pricingRules/types";
export type { SchemeType, ValueMode, Status, Scheme, Award, TaxRule, Policy, PricingState, Quote, Actor } from "./pricingRules/types";
export { readPricing, usePricing } from "./pricingRules/state";
export { studentOf, levelOf, feeItemsFor, feeNames, siblingsOf, employees } from "./pricingRules/lookups";
export { priceFor } from "./pricingRules/quote";
export { assignDiscount, endDiscount, saveScheme, saveTax, savePolicy } from "./pricingRules/actions";
