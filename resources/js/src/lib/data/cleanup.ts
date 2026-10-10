import { STORAGE_PREFIX } from "./store";

/**
 * Clean-up of everything older builds kept in this browser: every table now lives in the database,
 * and library, transport, communication, the local trash and the WAAFI test transactions were removed.
 */
export const clearBrowserCopies = () => {
    try {
        Object.keys(localStorage)
            .filter(key => key.startsWith(STORAGE_PREFIX) || key.startsWith("school-demo:"))
            .forEach(key => localStorage.removeItem(key));
        [
            "school-pricing-engine:v1", "school-pricing-engine:v2", "school-settings-waafi", "school-settings-waafi-transactions",
            "school-settings-branches", "school-organization",
            "school-settings-accounts", "school-settings-transfers", "school-settings-incomes",
            "school-reference-settings", "school-organization-profile", "school-branch-settings", "school-role-creators", "school-theme",
        ].forEach(key => localStorage.removeItem(key));
    } catch { /* storage blocked */ }
};
