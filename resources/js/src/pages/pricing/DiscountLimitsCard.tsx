import { useEffect, useState } from "react";
import Icon from "../../components/Icon";
import { Actor, Policy, savePolicy, usePricing } from "../../lib/pricing";
import { Toggle } from "../settings/settingsKit";
import { report } from "./shared";

/** Discount limits: stacking and the maximum combined discount. */
export default function DiscountLimitsCard({ actor }: { actor: Actor }) {
    const pricing = usePricing();
    const [policy, setPolicy] = useState<Policy>(pricing.policy);
    const policyDirty = JSON.stringify(policy) !== JSON.stringify(pricing.policy);
    const savedPolicy = JSON.stringify(pricing.policy);
    useEffect(() => { setPolicy(pricing.policy); }, [savedPolicy]); // eslint-disable-line react-hooks/exhaustive-deps
    return <section className="set-card pe-policy">
        <h3><Icon name="settings" size={18}/> Discount Limits</h3>
        <div className="set-card-body">
            <div className="pe-policy-row">
                <Toggle
                    tone="orange"
                    disabled={!actor.canConfigure}
                    on={policy.allowStacking}
                    onChange={on => setPolicy({ ...policy, allowStacking: on })}
                    label="Allow more than one discount per fee"
                />
                <b>Allow more than one discount per fee</b>
            </div>
            <div className="pe-policy-row">
                <input
                    type="number"
                    min={1}
                    max={100}
                    disabled={!actor.canConfigure}
                    value={policy.maxCombinedPercent}
                    onChange={e => setPolicy({ ...policy, maxCombinedPercent: Number(e.target.value) })}
                    aria-label="Maximum total discount"
                />
                <b>Maximum total discount (%)</b>
            </div>
        </div>
        {actor.canConfigure && <div className="set-card-foot">
            <button className="btn btn-primary" disabled={!policyDirty} onClick={() => report(savePolicy(actor, policy), "Discount limits saved")}>Save</button>
        </div>}
    </section>;
}
