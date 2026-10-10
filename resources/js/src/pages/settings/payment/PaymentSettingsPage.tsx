import { useState } from "react";
import { SettingsTabs } from "../settingsKit";
import { TABS, Tab, useLedger } from "./shared";
import AccountsTab from "./AccountsTab";
import TransferTab from "./TransferTab";
import IncomeTab from "./IncomeTab";
import WaafiTab from "./WaafiTab";

/** Settings → Payment Configurations: accounts, transfers, other income and the WAAFI gateway. */
export default function PaymentSettings() {
    const [tab, setTab] = useState<Tab>("accounts");
    const ledger = useLedger();
    return <div className="set-page">
        <SettingsTabs tabs={TABS} active={tab} onChange={setTab}/>
        {tab === "accounts" ? <AccountsTab ledger={ledger}/>
            : tab === "transfer" ? <TransferTab ledger={ledger}/>
            : tab === "income" ? <IncomeTab ledger={ledger}/>
            : <WaafiTab ledger={ledger}/>}
    </div>;
}
