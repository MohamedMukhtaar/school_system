import { useEffect, useState } from "react";
import { SettingsTabs } from "../settingsKit";
import { TABS, Tab, useLedger } from "./shared";
import AccountsTab from "./AccountsTab";
import TransferTab from "./TransferTab";
import IncomeTab from "./IncomeTab";
import WaafiTab from "./WaafiTab";
import { usePermission } from "../../../hooks/usePermission";

/** Settings → Payment Configurations: accounts, transfers, other income and the WAAFI gateway. */
export default function PaymentSettings() {
    const { hasPermission } = usePermission();
    const tabs = TABS.filter(item => hasPermission(item.permission));
    const [tab, setTab] = useState<Tab>(() => tabs[0]?.id || "accounts");
    const ledger = useLedger();
    useEffect(() => {
        if (!tabs.some(item => item.id === tab) && tabs[0]) setTab(tabs[0].id);
    }, [tab, tabs]);
    if (!tabs.length) return <div className="panel settings-empty"><h3>Payment Configurations</h3><p>You do not have permission to view payment configuration modules.</p></div>;
    return <div className="set-page">
        <SettingsTabs tabs={tabs} active={tab} onChange={setTab}/>
        {tab === "accounts" ? <AccountsTab ledger={ledger}/>
            : tab === "transfer" ? <TransferTab ledger={ledger}/>
            : tab === "income" ? <IncomeTab ledger={ledger}/>
            : <WaafiTab ledger={ledger}/>}
    </div>;
}
