import { useRemote, useSetting } from "../../lib/remote";
import { accounts as accountStore, incomes as incomeStore, transfers as transferStore } from "../../lib/remoteCollections";

export type Account = { id: string; number: string; type: string; institution: string; opening: number; status: boolean; createdAt: string; user: string; balance?: number };
export type Transfer = { id: string; ref: string; date: string; fromId: string; toId: string; amount: number; note: string; user: string };
export type Income = { id: string; ref: string; date: string; accountId: string; category: string; amount: number; description: string; user: string };
export type WaafiConfig = {
    enabled: boolean; partial: boolean; environment: "Sandbox" | "Production"; endpoint: string; merchantUid: string; apiUserId: string;
    hasKey: boolean; accountId: string; currency: string; timeout: number; countryCode: string; schema: string; channel: string; service: string;
};

export const ACCOUNT_TYPES = ["Bank", "Mobile Wallet", "Hormuud", "Cash"];
export const INCOME_CATEGORIES = ["Donation", "Uniform Sales", "Book Sales", "Transport", "Canteen", "Event / Trip", "Other"];

export const WAAFI_DEFAULTS: WaafiConfig = {
    enabled: false, partial: false, environment: "Sandbox", endpoint: "https://sandbox.waafipay.net/asm", merchantUid: "", apiUserId: "",
    hasKey: false, accountId: "", currency: "USD", timeout: 30, countryCode: "252", schema: "1.0", channel: "WEB", service: "API_PURCHASE",
};


/* Accounts, transfers and other income are saved in the database (see lib/remoteCollections.ts). */
export const useAccounts = () => useRemote(accountStore) as unknown as Account[];
export const useTransfers = () => useRemote(transferStore) as unknown as Transfer[];
export const useIncomes = () => useRemote(incomeStore) as unknown as Income[];
export { accountStore, incomeStore, transferStore };
/** WAAFI settings of the branch; the API key itself is kept on the server ("waafi.secret") and never sent back. */
export const useWaafi = (): [WaafiConfig, (next: WaafiConfig) => Promise<boolean>] => {
    const [config, save] = useSetting<WaafiConfig>("waafi", WAAFI_DEFAULTS);
    const [secret] = useSetting<{ is_set?: boolean } | null>("waafi.secret", null);
    return [{ ...WAAFI_DEFAULTS, ...config, hasKey: !!secret?.is_set }, save];
};

/** Account balance as kept by the database (opening + fee payments + income + transfers − expenses − salaries). */
export const balanceOf = (account: Account, transfers: Transfer[] = [], incomes: Income[] = []) =>
    account.balance ?? account.opening
        + incomes.filter(i => i.accountId === account.id).reduce((sum, i) => sum + i.amount, 0)
        + transfers.filter(t => t.toId === account.id).reduce((sum, t) => sum + t.amount, 0)
        - transfers.filter(t => t.fromId === account.id).reduce((sum, t) => sum + t.amount, 0);

export const accountLabel = (account?: Account) => account ? [account.institution, account.number].filter(Boolean).join("--") : "—";
