import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SettingsTabs } from "../settings/settingsKit";
import { TABS, Tab, useActor } from "./shared";
import FeeStructureTab from "./FeeStructureTab";
import SchemesTab from "./SchemesTab";
import StudentsTab from "./StudentsTab";
import TaxTab from "./TaxTab";
import CalculatorTab from "./CalculatorTab";

/** Pricing Engine: discount & scholarship rules, student discounts, tax and a fee calculator. */
export default function PricingEngine() {
    const [params] = useSearchParams();
    const [tab, setTab] = useState<Tab>(TABS.some(t => t.id === params.get("tab")) ? params.get("tab") as Tab : "fees");
    const actor = useActor();
    return <>
        <div className="breadcrumb settings-breadcrumb"><span>Dashboard</span><span>›</span><b>Pricing Engine</b></div>
        <section className="settings-shell panel pe-shell">
            <h1>Pricing Engine</h1>
            <div className="settings-content set-page">
                <SettingsTabs tabs={TABS} active={tab} onChange={setTab}/>
                {tab === "fees" ? <FeeStructureTab actor={actor}/>
                    : tab === "schemes" ? <SchemesTab actor={actor}/>
                    : tab === "students" ? <StudentsTab actor={actor}/>
                    : tab === "tax" ? <TaxTab actor={actor}/>
                    : <CalculatorTab/>}
            </div>
        </section>
    </>;
}
