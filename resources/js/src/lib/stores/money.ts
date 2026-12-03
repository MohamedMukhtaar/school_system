/* Money accounts, transfers between them, other income, and the Pricing Engine's discount schemes and tax rules. */
import { apiId, cap, editorName, lower, readSetting, RemoteRow, RemoteStore } from "../remote";
import { day, num, snake, text, words } from "./convert";

const PROVIDERS: Record<string, string> = { bank: "Bank", cash: "Cash", mobile: "Mobile Wallet" };
export const accounts = new RemoteStore<RemoteRow>({
    resource: "accounts",
    toUi: r => ({
        id: String(r.id), number: text(r.account_no), kind: text(r.account_type), type: text(r.provider) || PROVIDERS[r.account_type] || "Cash",
        institution: text(r.institution) || text(r.account_name), opening: num(r.opening_balance), balance: num(r.current_balance), status: r.status === "active",
        createdAt: day(r.created_at), user: editorName(r) || "System",
    }),
    toApi: u => ({
        account_name: [u.institution, u.number].filter(Boolean).join(" – "), institution: u.institution, account_no: u.number || null, provider: u.type,
        account_type: u.type === "Bank" ? "bank" : u.type === "Cash" ? "cash" : "mobile", opening_balance: num(u.opening), status: u.status === false ? "inactive" : "active",
    }),
});

export const transfers = new RemoteStore<RemoteRow>({
    resource: "account-transfers",
    visible: t => t.status !== "reversed",
    toUi: r => ({
        id: String(r.id), ref: text(r.reference_no), date: day(r.transfer_date), fromId: String(r.from_account_id), toId: String(r.to_account_id), amount: num(r.amount),
        note: text(r.remarks), status: text(r.status), user: editorName(r) || "System",
    }),
    toApi: u => ({
        from_account_id: Number(u.fromId), to_account_id: Number(u.toId), amount: num(u.amount), transfer_date: u.date, remarks: u.note || null,
        status: u.status || "active", reversal_reason: u.reason || null,
    }),
});

export const incomes = new RemoteStore<RemoteRow>({
    resource: "other-income",
    visible: i => i.status !== "cancelled",
    toUi: r => ({
        id: String(r.id), ref: text(r.reference_no), date: day(r.income_date), accountId: String(r.account_id ?? ""), category: text(r.source), amount: num(r.amount),
        description: text(r.description), status: text(r.status), user: editorName(r) || "System",
    }),
    toApi: u => ({
        account_id: u.accountId ? Number(u.accountId) : null, source: u.category, amount: num(u.amount), income_date: u.date, description: u.description || null,
        status: u.status || "active", cancel_reason: u.reason || null,
    }),
});

/* ------------------------------------------------------------ pricing engine */

export const schemes = new RemoteStore<RemoteRow>({
    resource: "discount-schemes",
    toUi: r => ({
        id: String(r.id), name: text(r.name), type: words(r.type), mode: r.mode === "fixed" ? "Fixed" : "Percentage", value: num(r.value),
        appliesTo: Array.isArray(r.applies_to) ? r.applies_to.map(String) : [], status: cap(r.status) || "Active",
    }),
    toApi: u => ({ name: u.name, type: snake(u.type), mode: lower(u.mode) || "percentage", value: num(u.value), applies_to: u.appliesTo || [], status: lower(u.status) || "active" }),
});

export const taxes = new RemoteStore<RemoteRow>({
    resource: "tax-rules",
    toUi: r => ({
        id: String(r.id), name: text(r.name), rate: num(r.rate), mode: r.mode === "inclusive" ? "Inclusive" : "Exclusive",
        appliesTo: Array.isArray(r.applies_to) ? r.applies_to.map(String) : [], status: cap(r.status) || "Active",
    }),
    toApi: u => ({ name: u.name, rate: num(u.rate), mode: lower(u.mode) || "exclusive", applies_to: u.appliesTo || [], status: lower(u.status) || "active" }),
});

/* ------------------------------------------------- payment methods ↔ accounts */

/** Payment methods on the screens ↔ money accounts (cash, mobile wallet, bank). */
export const METHOD_KIND: Record<string, string> = {
    Cash: "cash",
    "Bank Transfer": "bank",
    "Mobile Wallet": "mobile",
    "EVC Plus": "mobile",
    WAAFI: "mobile",
};
export const KIND_METHOD: Record<string, string> = { cash: "Cash", mobile: "Mobile Wallet", bank: "Bank Transfer", card: "Bank Transfer", cheque: "Bank Transfer" };

const activeAccounts = () => accounts.rows.filter(account => account.status !== false);
type WaafiPaymentConfig = { enabled?: boolean; accountId?: string };
const waafiAccount = (config: WaafiPaymentConfig = readSetting<WaafiPaymentConfig>("waafi", {})) => {
    return config.enabled && config.accountId
        ? activeAccounts().find(account => account.kind === "mobile" && String(account.id) === String(config.accountId))
        : undefined;
};

/** Show only methods that are backed by an active Finance Account. */
export const paymentMethodOptions = (waafiConfig: WaafiPaymentConfig = readSetting<WaafiPaymentConfig>("waafi", {})) => {
    const active = activeAccounts();
    const label = (account: RemoteRow) => String(account.institution || account.type || account.number || "Finance account");
    const options: { value: string; label: string; pick: string }[] = [];
    const cash = active.find(account => account.kind === "cash");
    const bank = active.find(account => account.kind === "bank");
    const waafi = waafiAccount(waafiConfig);
    const wallet = active.find(account => account.kind === "mobile" && account !== waafi);
    if (cash) options.push({ value: "Cash", label: `Cash — ${label(cash)}`, pick: "Cash" });
    if (bank) options.push({ value: "Bank Transfer", label: `Bank Transfer — ${label(bank)}`, pick: "Bank Transfer" });
    if (waafi) options.push({ value: "WAAFI", label: `WAAFI Wallet — ${label(waafi)}`, pick: "WAAFI Wallet" });
    if (wallet) options.push({ value: "Mobile Wallet", label: `Mobile Wallet — ${label(wallet)}`, pick: "Mobile Wallet" });
    return options;
};

/** Find an active Finance Account by id. */
export const accountById = (accountId: unknown): RemoteRow | undefined =>
    activeAccounts().find(account => String(account.id) === String(accountId || ""));

/** UI Payment Method label derived from a Finance Account's kind. */
export const methodForAccount = (accountId: unknown): string => {
    const account = accountById(accountId);
    return account ? (KIND_METHOD[String(account.kind || "cash")] || "Cash") : "Cash";
};

/** The exact active Finance Account a method is allowed to post to; never fall back to another type. */
export const accountFor = (method: unknown): number | null => {
    const name = text(method);
    const active = activeAccounts();
    const match = name === "WAAFI"
        ? waafiAccount()
        : active.find(account => account.kind === METHOD_KIND[name]);
    return match ? apiId(match) : null;
};
