import { Account, balanceOf, useAccounts, useIncomes, useTransfers, useWaafi } from "../settingsData";

export type Tab = "accounts" | "transfer" | "income" | "waafi";

export const TABS: { id: Tab; label: string; permission: string }[] = [
    { id: "accounts", label: "Accounts", permission: "view accounts" },
    { id: "transfer", label: "Money Transfer", permission: "view account transfers" },
    { id: "income", label: "Other Income", permission: "view other income" },
    { id: "waafi", label: "WAAFI", permission: "manage payment gateway" },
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
