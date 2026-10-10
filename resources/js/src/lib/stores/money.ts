/* Money accounts, transfers between them, other income, and the Pricing Engine's discount schemes and tax rules. */
import { apiId, cap, editorName, lower, RemoteRow, RemoteStore } from "../remote";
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
export const METHOD_KIND: Record<string, string> = { Cash: "cash", "EVC Plus": "mobile", "Bank Transfer": "bank" };
export const KIND_METHOD: Record<string, string> = { cash: "Cash", mobile: "EVC Plus", bank: "Bank Transfer", card: "Bank Transfer", cheque: "Bank Transfer" };
/** The active account a payment method goes to (first active account when none matches). */
export const accountFor = (method: unknown): number | null => {
    const active = accounts.rows.filter(a => a.status !== false);
    const match = active.find(a => a.kind === METHOD_KIND[text(method)]) || active[0];
    return match ? apiId(match) : null;
};
