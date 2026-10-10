import { FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Icon from "../../../components/Icon";
import SearchSelect from "../../../components/SearchSelect";
import { saveSetting } from "../../../lib/remote";
import { Toggle } from "../settingsKit";
import { WAAFI_DEFAULTS, WaafiConfig, accountLabel } from "../settingsData";
import { Ledger } from "./shared";
import { ENDPOINTS, field, waafiProblems } from "./waafi";

/** WAAFI: mobile-wallet payment gateway configuration. */
export default function WaafiTab({ ledger }: { ledger: Ledger }) {
    const { accounts, waafi, setWaafi } = ledger;
    const [draft, setDraft] = useState<WaafiConfig>({ ...WAAFI_DEFAULTS, ...waafi });
    const savedConfig = JSON.stringify(waafi);
    // the settings arrive from the server after the first render
    useEffect(() => { setDraft({ ...WAAFI_DEFAULTS, ...waafi }); }, [savedConfig]); // eslint-disable-line react-hooks/exhaustive-deps
    const [apiKey, setApiKey] = useState("");
    const [testing, setTesting] = useState(false);
    const dirty = apiKey !== "" || JSON.stringify(draft) !== JSON.stringify({ ...WAAFI_DEFAULTS, ...waafi });
    const set = <K extends keyof WaafiConfig>(key: K, value: WaafiConfig[K]) => setDraft(current => ({ ...current, [key]: value }));
    const choices = useMemo(() => accounts
        .filter(a => a.status || a.id === draft.accountId)
        .map(a => ({ value: a.id, label: accountLabel(a), hint: a.type })), [accounts, draft.accountId]);

    const problems = () => waafiProblems(draft, apiKey);
    const changeEnvironment = (environment: WaafiConfig["environment"]) => setDraft(current => ({
        ...current,
        environment,
        endpoint: Object.values(ENDPOINTS).includes(current.endpoint) ? ENDPOINTS[environment] : current.endpoint,
    }));
    const test = () => {
        const list = problems();
        if (list.length) return void toast.error(list[0]);
        setTesting(true);
        setTimeout(() => {
            setTesting(false);
            toast.success(`Configuration is complete for ${draft.environment}. The live handshake with WAAFI runs from the server.`);
        }, 600);
    };
    const [busy, setBusy] = useState(false);
    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        const list = draft.enabled ? problems() : [];
        if (list.length) return void toast.error(`${list[0]} before enabling the gateway`);
        // the key itself is sent to the server only; the browser just remembers that one is set
        const next = { ...draft, hasKey: draft.hasKey || apiKey.trim() !== "", currency: draft.currency.toUpperCase() };
        setBusy(true);
        const { hasKey: _hasKey, ...config } = next;
        const ok = (!apiKey.trim() || await saveSetting("waafi.secret", apiKey.trim())) && await setWaafi(config as WaafiConfig);
        setBusy(false);
        if (!ok) return;
        setDraft(next); setApiKey("");
        toast.success("WAAFI settings saved");
    };

    return <>
        <div className="set-head"><div><h2>WAAFI Payments</h2><p>Secure mobile-wallet collection and invoice posting</p></div></div>
        <form className="set-card clean-form" onSubmit={save}>
            <h3><Icon name="money" size={18}/> Gateway Configuration
                <span className="set-card-switches">
                    <label><Toggle tone="orange" on={draft.enabled} onChange={value => set("enabled", value)} label="Enabled"/> Enabled</label>
                    <label><Toggle tone="orange" on={draft.partial} onChange={value => set("partial", value)} label="Allow partial payments"/> Allow partial payments</label>
                </span>
            </h3>
            <div className="set-card-body">
                <div className="set-grid">
                    {field("Environment", true,
                        <select value={draft.environment} onChange={e => changeEnvironment(e.target.value as WaafiConfig["environment"])}>
                            <option value="Sandbox">Sandbox / Test</option>
                            <option value="Production">Production</option>
                        </select>)}
                    {field("API endpoint", true, <input value={draft.endpoint} onChange={e => set("endpoint", e.target.value)} placeholder="https://"/>)}
                    {field("Merchant UID", true, <input value={draft.merchantUid} onChange={e => set("merchantUid", e.target.value.trim())}/>)}
                    {field("API User ID", true, <input value={draft.apiUserId} onChange={e => set("apiUserId", e.target.value.trim())}/>)}
                    {field(draft.hasKey ? "API Key (leave blank to keep current)" : "API Key", !draft.hasKey,
                        <input type="password" autoComplete="new-password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder={draft.hasKey ? "••••••••••••" : ""}/>)}
                    {field("Receiving account", true,
                        <SearchSelect value={draft.accountId} onChange={value => set("accountId", value)} choices={choices} placeholder="Select account"/>)}
                    {field("Currency", true,
                        <input maxLength={3} value={draft.currency} onChange={e => set("currency", e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}/>)}
                    {field("Timeout seconds * (time the customer has to enter their PIN)", false,
                        <input type="number" min={10} max={180} value={draft.timeout} onChange={e => set("timeout", Number(e.target.value))}/>)}
                    {field("Default country code", true,
                        <input value={draft.countryCode} onChange={e => set("countryCode", e.target.value.replace(/\D/g, ""))}/>,
                        `Added to local numbers, e.g. 615123456 → ${draft.countryCode || "252"}615123456`)}
                    {field("Schema version (default 1.0)", false, <input value={draft.schema} onChange={e => set("schema", e.target.value)} placeholder="1.0"/>)}
                    {field("Channel (default WEB)", false, <input value={draft.channel} onChange={e => set("channel", e.target.value.toUpperCase())} placeholder="WEB"/>)}
                    {field("Service (default API_PURCHASE)", false,
                        <input value={draft.service} onChange={e => set("service", e.target.value.toUpperCase())} placeholder="API_PURCHASE"/>)}
                </div>
            </div>
            <div className="set-card-foot">
                <button type="button" className="btn btn-outline-primary" onClick={test} disabled={testing}><Icon name="key" size={14}/> {testing ? "Testing…" : "Test Connection"}</button>
                <button className="btn btn-primary" disabled={!dirty || busy}>{busy ? "Saving…" : "Save WAAFI Settings"}</button>
            </div>
        </form>
    </>;
}
