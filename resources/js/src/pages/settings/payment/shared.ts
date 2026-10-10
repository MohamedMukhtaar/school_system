import { Account, balanceOf, useAccounts, useIncomes, useTransfers, useWaafi } from "../settingsData";

export type Tab = "accounts" | "transfer" | "income" | "waafi";

export const TABS: { id: Tab; label: string }[] = [
    { id: "accounts", label: "Accounts" },
    { id: "transfer", label: "Money Transfer" },
    { id: "income", label: "Other Income" },
    { id: "waafi", label: "WAAFI" },
];

/** Shared ledger state so every tab sees the same balances. */
export function useLedger() {
    const accounts = useAccounts();
    const transfers = useTransfers();
    const incomes = useIncomes();
    const [waafi, setWaafi] = useWaafi();
    const balance = (account: Account) => balanceOf(account, transfers, incomes);
    return { accounts, transfers, incomes, waafi, setWaafi, balance };
}

export type Ledger = ReturnType<typeof useLedger>;
