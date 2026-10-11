import { useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import { useSetting } from "../../lib/remote";
import "./SchoolFeaturesSettings.css";

export default function SchoolFeaturesSettings() {
    const [usesSchoolBus, saveUsesSchoolBus] = useSetting<boolean>("school.uses_bus", false);
    const [busy, setBusy] = useState(false);

    const toggleBus = async () => {
        const next = !usesSchoolBus;
        setBusy(true);
        const saved = await saveUsesSchoolBus(next);
        setBusy(false);
        if (saved) toast.success(next ? "School bus service enabled" : "School bus service disabled");
    };

    return <div className="set-page school-features-settings">
        <div className="set-head"><div><h2>School Features</h2><p>Turn optional services on or off for the selected branch.</p></div></div>
        <section className="set-card">
            <h3><Icon name="school" size={18}/> Student Services</h3>
            <div className="set-card-body">
                <div className="school-feature-row">
                    <div><b>School Bus / Transportation</b><p>Show and manage a bus fee on student records for this branch.</p></div>
                    <span className="school-feature-control">
                        <span>{usesSchoolBus ? "Enabled" : "Disabled"}</span>
                        <button disabled={busy} type="button" aria-label="Toggle school bus service" aria-pressed={usesSchoolBus} className={`mini-toggle ${usesSchoolBus ? "on" : ""}`} onClick={toggleBus}><i/></button>
                    </span>
                </div>
                <p className="school-feature-note">When disabled, Bus Fee is hidden from the Students form, datatable, import template and exports. Existing saved fees are preserved.</p>
            </div>
        </section>
    </div>;
}
