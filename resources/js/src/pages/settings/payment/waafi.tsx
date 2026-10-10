import React from "react";
import { WaafiConfig } from "../settingsData";

export const ENDPOINTS: Record<WaafiConfig["environment"], string> = {
    Sandbox: "https://sandbox.waafipay.net/asm",
    Production: "https://api.waafipay.net/asm",
};

/** Everything that keeps the WAAFI configuration from being usable, in display order. */
export function waafiProblems(draft: WaafiConfig, apiKey: string) {
    const list: string[] = [];
    if (!/^https:\/\/\S+$/.test(draft.endpoint.trim())) list.push("API endpoint must be an https:// address");
    if (!draft.merchantUid.trim()) list.push("Merchant UID is required");
    if (!draft.apiUserId.trim()) list.push("API User ID is required");
    if (!draft.hasKey && !apiKey.trim()) list.push("API Key is required");
    if (!draft.accountId) list.push("Choose the receiving account");
    if (!/^[A-Z]{3}$/.test(draft.currency)) list.push("Currency must be a 3-letter code, e.g. USD");
    if (!(draft.timeout >= 10 && draft.timeout <= 180)) list.push("Timeout must be between 10 and 180 seconds");
    if (!/^\d{1,4}$/.test(draft.countryCode)) list.push("Country code must be digits only, e.g. 252");
    return list;
}

/** One labelled control of the gateway form. */
export const field = (label: string, required: boolean, control: React.ReactNode, hint?: string) => (
    <label className="field">
        <span>{label}{required && " *"}</span>
        {control}
        {hint && <small className="field-hint">{hint}</small>}
    </label>
);
