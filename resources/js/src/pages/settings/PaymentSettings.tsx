import React, { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import DeleteDialog from "../../components/DeleteDialog";
import SearchSelect from "../../components/SearchSelect";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import { SettingsHead, SettingsTabs, Toggle, longDate, money, todayIso } from "./settingsKit";
import { attempt, saveSetting } from "../../lib/remote";
import {
    ACCOUNT_TYPES, INCOME_CATEGORIES, WAAFI_DEFAULTS, Account, Income, Transfer, WaafiConfig,
    accountLabel, accountStore, balanceOf, incomeStore, transferStore, useAccounts, useIncomes, useTransfers, useWaafi,
} from "./settingsData";

type Tab = "accounts" | "transfer" | "income" | "waafi";
const TABS: { id: Tab; label: string }[] = [
    { id: "accounts", label: "Accounts" },
    { id: "transfer", label: "Money Transfer" },
    { id: "income", label: "Other Income" },
    { id: "waafi", label: "WAAFI" },
];

/** Shared ledger state so every tab sees the same balances. */
function useLedger() {
    const accounts = useAccounts();
    const transfers = useTransfers();
    const incomes = useIncomes();
    const [waafi, setWaafi] = useWaafi();
    const balance = (account: Account) => balanceOf(account, transfers, incomes);
    return { accounts, transfers, incomes, waafi, setWaafi, balance };
}
type Ledger = ReturnType<typeof useLedger>;

/* ------------------------------------------------------------------ Accounts */

const EMPTY_ACCOUNT = { number: "", type: "Bank", institution: "", opening: "0" };

function AccountsTab({ ledger }: { ledger: Ledger }) {
    const { accounts, transfers, incomes, waafi, balance } = ledger;
    const [busy, setBusy] = useState(false);
    const view = useRef<Account[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [status, setStatus] = useState("");
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<Account | null>(null);
    const [form, setForm] = useState(EMPTY_ACCOUNT);
    const [deleting, setDeleting] = useState<Account | null>(null);
    const original = editing ? { number: editing.number, type: editing.type, institution: editing.institution, opening: String(editing.opening) } : EMPTY_ACCOUNT;
    const dirty = JSON.stringify(form) !== JSON.stringify(original);
    const used = (a: Account) => transfers.some(t => t.fromId === a.id || t.toId === a.id) || incomes.some(i => i.accountId === a.id);

    const openForm = (account: Account | null) => {
        setEditing(account);
        setForm(account ? { number: account.number, type: account.type, institution: account.institution, opening: String(account.opening) } : EMPTY_ACCOUNT);
        setOpen(true);
    };
    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        const number = form.number.trim();
        const opening = Number(form.opening);
        if (!Number.isFinite(opening) || opening < 0) return void toast.error("Opening balance must be zero or more");
        if (accounts.some(a => a.id !== editing?.id && a.number === number && a.institution.toLowerCase() === form.institution.trim().toLowerCase())) return void toast.error("This account already exists");
        const values = { number, type: form.type, institution: form.institution.trim(), opening };
        setBusy(true);
        const ok = await attempt(() => editing ? accountStore.update({ ...editing, ...values }) : accountStore.create({ ...values, status: true }), editing ? "Account updated" : "Account added");
        setBusy(false);
        if (ok) setOpen(false);
    };

    const columns: Column<Account>[] = [
        { key: "id", header: "ID" },
        { key: "number", header: "Account No" },
        { key: "type", header: "Type" },
        { key: "institution", header: "Institution" },
        { key: "opening", header: "Opening Balance", value: a => a.opening, render: a => money(a.opening) },
        { key: "balance", header: "Balance", value: a => balance(a), render: a => <b className="text-title">{money(balance(a))}</b> },
        { key: "createdAt", header: "Datetime", render: a => longDate(a.createdAt) },
        { key: "status", header: "Status", value: a => a.status ? "Active" : "Inactive", render: a => <Toggle on={a.status} label={`Account ${a.number} active`} onChange={next => {
            if (!next && waafi.enabled && waafi.accountId === a.id) return void toast.error("This account receives WAAFI payments — disable WAAFI or pick another account first");
            void attempt(() => accountStore.update({ ...a, status: next }), next ? "Account activated" : "Account deactivated");
        }}/> },
        { key: "user", header: "User" },
    ];
    const rows = accounts.filter(a => !status || (status === "Active") === a.status);

    return <>
        <SettingsHead title="Bank Accounts" subtitle="Manage your Accounts List" sheet={() => sheetFromColumns(columns, view.current)} onDownload onRefresh={() => void accountStore.load(true).then(() => toast.success("Accounts refreshed"))} collapsed={collapsed} onCollapse={() => setCollapsed(!collapsed)}>
            <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Account</button>
        </SettingsHead>
        {!collapsed && <DataTable rows={rows} columns={columns} title="Bank Accounts" viewRef={view}
            filters={<select value={status} onChange={e => setStatus(e.target.value)} aria-label="Status"><option value="">Status</option><option>Active</option><option>Inactive</option></select>}
            actions={a => <><button title="Edit" onClick={() => openForm(a)}><Icon name="edit" size={15}/></button><button title="Delete" className="danger" onClick={() => setDeleting(a)}><Icon name="delete" size={15}/></button></>}/>}
        <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Account" : "Add Account"} footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="account-form" disabled={!dirty || busy}>{editing ? "Save Changes" : "Add Account"}</button></>}>
            <form id="account-form" className="form-grid clean-form" onSubmit={save}>
                <label className="field"><span>Account Number <i>*</i></span><input required value={form.number} onChange={e => setForm({ ...form, number: e.target.value.replace(/[^0-9A-Za-z-]/g, "") })}/></label>
                <label className="field"><span>Account Type <i>*</i></span><select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>{ACCOUNT_TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
                <label className="field"><span>Institution <i>*</i></span><input required value={form.institution} onChange={e => setForm({ ...form, institution: e.target.value })} placeholder="e.g. Premier Bank"/></label>
                <label className="field"><span>Opening Balance</span><input type="number" min={0} step="0.01" value={form.opening} disabled={!!editing && used(editing)} onChange={e => setForm({ ...form, opening: e.target.value })}/></label>
            </form>
        </Modal>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete Account" message={`Are you sure you want to delete account ${deleting?.number || ""}?`}
            blocked={deleting ? used(deleting) ? "This account has transfers or income recorded against it. Deactivate it instead." : waafi.accountId === deleting.id ? "This account receives WAAFI payments. Choose another receiving account first." : null : null}
            onDelete={async reason => { if (!deleting) return; if (await attempt(() => accountStore.remove(deleting.id, reason), "Account deleted")) setDeleting(null); }}/>
    </>;
}

/* ------------------------------------------------------------ Money Transfer */

function TransferTab({ ledger }: { ledger: Ledger }) {
    const { accounts, transfers, balance } = ledger;
    const [busy, setBusy] = useState(false);
    const view = useRef<Transfer[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({ fromId: "", toId: "", amount: "", date: todayIso(), note: "" });
    const [deleting, setDeleting] = useState<Transfer | null>(null);
    const byId = (id: string) => accounts.find(a => a.id === id);
    const active = accounts.filter(a => a.status);
    const from = byId(form.fromId);
    const available = from ? balance(from) : 0;
    const amount = Number(form.amount);

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        if (form.fromId === form.toId) return void toast.error("Choose two different accounts");
        if (!(amount > 0)) return void toast.error("Enter an amount greater than zero");
        if (amount > available + 1e-9) return void toast.error(`Only ${money(available)} is available in the source account`);
        setBusy(true);
        // the server gives the transfer its reference (TRF-0001 …) and updates both balances
        const ok = await attempt(() => transferStore.create({ date: form.date, fromId: form.fromId, toId: form.toId, amount: Math.round(amount * 100) / 100, note: form.note.trim() }), "Transfer recorded");
        setBusy(false);
        if (ok) { setOpen(false); void accountStore.load(true); }
    };
    // undoing a transfer must not leave the destination account negative
    const reversalProblem = (t: Transfer) => { const to = byId(t.toId); return to && balance(to) - t.amount < -1e-9 ? `Reversing this transfer would leave ${accountLabel(to)} below zero.` : null; };

    const columns: Column<Transfer>[] = [
        { key: "ref", header: "Reference" },
        { key: "date", header: "Date", render: t => longDate(t.date) },
        { key: "from", header: "From Account", value: t => accountLabel(byId(t.fromId)) },
        { key: "to", header: "To Account", value: t => accountLabel(byId(t.toId)) },
        { key: "amount", header: "Amount", value: t => t.amount, render: t => <b className="text-title">{money(t.amount)}</b> },
        { key: "note", header: "Note", value: t => t.note || "—" },
        { key: "user", header: "User" },
    ];

    return <>
        <SettingsHead title="Money Transfer" subtitle="Move funds between school accounts" sheet={() => sheetFromColumns(columns, view.current)} onRefresh={() => void transferStore.load(true).then(() => toast.success("Transfers refreshed"))} collapsed={collapsed} onCollapse={() => setCollapsed(!collapsed)}>
            <button className="btn btn-primary" disabled={active.length < 2} title={active.length < 2 ? "Add at least two active accounts" : undefined} onClick={() => { setForm({ fromId: active[0]?.id || "", toId: active[1]?.id || "", amount: "", date: todayIso(), note: "" }); setOpen(true); }}><Icon name="plus" size={16}/> New Transfer</button>
        </SettingsHead>
        {!collapsed && <DataTable rows={transfers} columns={columns} title="Money Transfer" viewRef={view} emptyText="No transfers yet." searchPlaceholder="Search transfers"
            actions={t => <button title="Reverse transfer" className="danger" onClick={() => setDeleting(t)}><Icon name="delete" size={15}/></button>}/>}
        <Modal open={open} onClose={() => setOpen(false)} title="New Transfer" footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="transfer-form" disabled={busy || !form.fromId || !form.toId || !(amount > 0)}>Transfer</button></>}>
            <form id="transfer-form" className="form-grid clean-form" onSubmit={save}>
                <label className="field"><span>From Account <i>*</i></span><select required value={form.fromId} onChange={e => { const fromId = e.target.value; setForm({ ...form, fromId, toId: form.toId === fromId ? active.find(a => a.id !== fromId)?.id || "" : form.toId }); }}>{active.map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}</select><small className="field-hint">Available: {money(available)}</small></label>
                <label className="field"><span>To Account <i>*</i></span><select required value={form.toId} onChange={e => setForm({ ...form, toId: e.target.value })}>{active.filter(a => a.id !== form.fromId).map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}</select></label>
                <label className="field"><span>Amount <i>*</i></span><input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/></label>
                <label className="field"><span>Date <i>*</i></span><input required type="date" max={todayIso()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/></label>
                <label className="field full"><span>Note</span><input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="Reason for the transfer"/></label>
            </form>
        </Modal>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Reverse Transfer" message={`Reverse ${deleting?.ref || "this transfer"} and return ${money(deleting?.amount || 0)} to the source account?`}
            blocked={deleting ? reversalProblem(deleting) : null}
            onDelete={async reason => { if (!deleting) return; if (await attempt(() => transferStore.update({ ...deleting, status: "reversed", reason }), "Transfer reversed")) { setDeleting(null); void accountStore.load(true); } }}/>
    </>;
}

/* -------------------------------------------------------------- Other Income */

function IncomeTab({ ledger }: { ledger: Ledger }) {
    const { accounts, incomes, balance } = ledger;
    const [busy, setBusy] = useState(false);
    const view = useRef<Income[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [category, setCategory] = useState("");
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({ accountId: "", category: INCOME_CATEGORIES[0], amount: "", date: todayIso(), description: "" });
    const [deleting, setDeleting] = useState<Income | null>(null);
    const byId = (id: string) => accounts.find(a => a.id === id);
    const active = accounts.filter(a => a.status);
    const amount = Number(form.amount);

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        if (!(amount > 0)) return void toast.error("Enter an amount greater than zero");
        setBusy(true);
        const ok = await attempt(() => incomeStore.create({ date: form.date, accountId: form.accountId, category: form.category, amount: Math.round(amount * 100) / 100, description: form.description.trim() }), "Income recorded");
        setBusy(false);
        if (ok) { setOpen(false); void accountStore.load(true); }
    };
    const removalProblem = (i: Income) => { const account = byId(i.accountId); return account && balance(account) - i.amount < -1e-9 ? `Part of this income has already been transferred out of ${accountLabel(account)}.` : null; };

    const columns: Column<Income>[] = [
        { key: "ref", header: "Reference" },
        { key: "date", header: "Date", render: i => longDate(i.date) },
        { key: "account", header: "Account", value: i => accountLabel(byId(i.accountId)) },
        { key: "category", header: "Category" },
        { key: "amount", header: "Amount", value: i => i.amount, render: i => <b className="text-success">{money(i.amount)}</b> },
        { key: "description", header: "Description", value: i => i.description || "—" },
        { key: "user", header: "User" },
    ];
    const rows = incomes.filter(i => !category || i.category === category);
    const total = rows.reduce((sum, i) => sum + i.amount, 0);

    return <>
        <SettingsHead title="Other Income" subtitle="Record income that does not come from student fees" sheet={() => sheetFromColumns(columns, view.current)} onRefresh={() => void incomeStore.load(true).then(() => toast.success("Income refreshed"))} collapsed={collapsed} onCollapse={() => setCollapsed(!collapsed)}>
            <button className="btn btn-primary" disabled={!active.length} onClick={() => { setForm({ accountId: active[0]?.id || "", category: INCOME_CATEGORIES[0], amount: "", date: todayIso(), description: "" }); setOpen(true); }}><Icon name="plus" size={16}/> Add Income</button>
        </SettingsHead>
        {!collapsed && <DataTable rows={rows} columns={columns} title="Other Income" viewRef={view} emptyText="No other income recorded." searchPlaceholder="Search income"
            filters={<select value={category} onChange={e => setCategory(e.target.value)} aria-label="Category"><option value="">All categories</option>{INCOME_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>}
            footer={rows.length ? <tr className="set-total"><td colSpan={5}>Total</td><td>{money(total)}</td><td colSpan={3}/></tr> : undefined}
            actions={i => <button title="Delete" className="danger" onClick={() => setDeleting(i)}><Icon name="delete" size={15}/></button>}/>}
        <Modal open={open} onClose={() => setOpen(false)} title="Add Income" footer={<><button className="btn btn-cancel" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" form="income-form" disabled={busy || !form.accountId || !(amount > 0)}>Add Income</button></>}>
            <form id="income-form" className="form-grid clean-form" onSubmit={save}>
                <label className="field"><span>Receiving Account <i>*</i></span><select required value={form.accountId} onChange={e => setForm({ ...form, accountId: e.target.value })}>{active.map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}</select></label>
                <label className="field"><span>Category <i>*</i></span><select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{INCOME_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
                <label className="field"><span>Amount <i>*</i></span><input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/></label>
                <label className="field"><span>Date <i>*</i></span><input required type="date" max={todayIso()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/></label>
                <label className="field full"><span>Description</span><input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label>
            </form>
        </Modal>
        <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete Income" message={`Are you sure you want to delete ${deleting?.ref || "this income"}?`}
            blocked={deleting ? removalProblem(deleting) : null}
            onDelete={async reason => { if (!deleting) return; if (await attempt(() => incomeStore.update({ ...deleting, status: "cancelled", reason }), "Income cancelled")) { setDeleting(null); void accountStore.load(true); } }}/>
    </>;
}

/* --------------------------------------------------------------------- WAAFI */

const ENDPOINTS: Record<WaafiConfig["environment"], string> = { Sandbox: "https://sandbox.waafipay.net/asm", Production: "https://api.waafipay.net/asm" };

function WaafiTab({ ledger }: { ledger: Ledger }) {
    const { accounts, waafi, setWaafi } = ledger;
    const [draft, setDraft] = useState<WaafiConfig>({ ...WAAFI_DEFAULTS, ...waafi });
    const savedConfig = JSON.stringify(waafi);
    // the settings arrive from the server after the first render
    useEffect(() => { setDraft({ ...WAAFI_DEFAULTS, ...waafi }); }, [savedConfig]); // eslint-disable-line react-hooks/exhaustive-deps
    const [apiKey, setApiKey] = useState("");
    const [testing, setTesting] = useState(false);
    const dirty = apiKey !== "" || JSON.stringify(draft) !== JSON.stringify({ ...WAAFI_DEFAULTS, ...waafi });
    const set = <K extends keyof WaafiConfig>(key: K, value: WaafiConfig[K]) => setDraft(current => ({ ...current, [key]: value }));
    const choices = useMemo(() => accounts.filter(a => a.status || a.id === draft.accountId).map(a => ({ value: a.id, label: accountLabel(a), hint: a.type })), [accounts, draft.accountId]);

    const problems = () => {
        const list: string[] = [];
        if (!/^https:\/\/\S+$/.test(draft.endpoint.trim())) list.push("API endpoint must be an https:// address");
        if (!draft.merchantUid.trim()) list.push("Merchant UID is required");
        if (!draft.apiUserId.trim()) list.push("API User ID is required");
        if (!draft.hasKey && !apiKey.trim()) list.push("API Key is required");
        if (!draft.accountId) list.push("Choose the receiving account");
        if (!/^[A-Z]{3}$/.test(draft.currency)) list.push("Currency must be a 3-letter code, e.g. USD");
        if (!(draft.timeout >= 10 && draft.timeout <= 180)) list.push("Timeout must be between 10 and 180 seconds");
        if (!/^\d{1,4}$/.test(draft.countryCode)) list.push("Country code must be digits only, e.g. 252");
        return list;
    };
    const changeEnvironment = (environment: WaafiConfig["environment"]) => setDraft(current => ({ ...current, environment, endpoint: Object.values(ENDPOINTS).includes(current.endpoint) ? ENDPOINTS[environment] : current.endpoint }));
    const test = () => {
        const list = problems();
        if (list.length) return void toast.error(list[0]);
        setTesting(true);
        setTimeout(() => { setTesting(false); toast.success(`Configuration is complete for ${draft.environment}. The live handshake with WAAFI runs from the server.`); }, 600);
    };
    const [busy, setBusy] = useState(false);
    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        const list = draft.enabled ? problems() : [];
        if (list.length) return void toast.error(`${list[0]} before enabling the gateway`);
        // the key itself is sent to the server only; the browser just remembers that one is set
        const next = { ...draft, hasKey: draft.hasKey || apiKey.trim() !== "", currency: draft.currency.toUpperCase() };
        setBusy(true);
        const { hasKey: _hasKey, ...config } = next;
        const ok = (!apiKey.trim() || await saveSetting("waafi.secret", apiKey.trim())) && await setWaafi(config as WaafiConfig);
        setBusy(false);
        if (!ok) return;
        setDraft(next); setApiKey("");
        toast.success("WAAFI settings saved");
    };

    const field = (label: string, required: boolean, control: React.ReactNode, hint?: string) => <label className="field"><span>{label}{required && " *"}</span>{control}{hint && <small className="field-hint">{hint}</small>}</label>;

    return <>
        <div className="set-head"><div><h2>WAAFI Payments</h2><p>Secure mobile-wallet collection and invoice posting</p></div></div>
        <form className="set-card clean-form" onSubmit={save}>
            <h3><Icon name="money" size={18}/> Gateway Configuration
                <span className="set-card-switches">
                    <label><Toggle tone="orange" on={draft.enabled} onChange={value => set("enabled", value)} label="Enabled"/> Enabled</label>
                    <label><Toggle tone="orange" on={draft.partial} onChange={value => set("partial", value)} label="Allow partial payments"/> Allow partial payments</label>
                </span>
            </h3>
            <div className="set-card-body">
                <div className="set-grid">
                    {field("Environment", true, <select value={draft.environment} onChange={e => changeEnvironment(e.target.value as WaafiConfig["environment"])}><option value="Sandbox">Sandbox / Test</option><option value="Production">Production</option></select>)}
                    {field("API endpoint", true, <input value={draft.endpoint} onChange={e => set("endpoint", e.target.value)} placeholder="https://"/>)}
                    {field("Merchant UID", true, <input value={draft.merchantUid} onChange={e => set("merchantUid", e.target.value.trim())}/>)}
                    {field("API User ID", true, <input value={draft.apiUserId} onChange={e => set("apiUserId", e.target.value.trim())}/>)}
                    {field(draft.hasKey ? "API Key (leave blank to keep current)" : "API Key", !draft.hasKey, <input type="password" autoComplete="new-password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder={draft.hasKey ? "••••••••••••" : ""}/>)}
                    {field("Receiving account", true, <SearchSelect value={draft.accountId} onChange={value => set("accountId", value)} choices={choices} placeholder="Select account"/>)}
                    {field("Currency", true, <input maxLength={3} value={draft.currency} onChange={e => set("currency", e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}/>)}
                    {field("Timeout seconds * (time the customer has to enter their PIN)", false, <input type="number" min={10} max={180} value={draft.timeout} onChange={e => set("timeout", Number(e.target.value))}/>)}
                    {field("Default country code", true, <input value={draft.countryCode} onChange={e => set("countryCode", e.target.value.replace(/\D/g, ""))}/>, `Added to local numbers, e.g. 615123456 → ${draft.countryCode || "252"}615123456`)}
                    {field("Schema version (default 1.0)", false, <input value={draft.schema} onChange={e => set("schema", e.target.value)} placeholder="1.0"/>)}
                    {field("Channel (default WEB)", false, <input value={draft.channel} onChange={e => set("channel", e.target.value.toUpperCase())} placeholder="WEB"/>)}
                    {field("Service (default API_PURCHASE)", false, <input value={draft.service} onChange={e => set("service", e.target.value.toUpperCase())} placeholder="API_PURCHASE"/>)}
                </div>
            </div>
            <div className="set-card-foot">
                <button type="button" className="btn btn-outline-primary" onClick={test} disabled={testing}><Icon name="key" size={14}/> {testing ? "Testing…" : "Test Connection"}</button>
                <button className="btn btn-primary" disabled={!dirty || busy}>{busy ? "Saving…" : "Save WAAFI Settings"}</button>
            </div>
        </form>
    </>;
}

/** Settings → Payment Configurations: accounts, transfers, other income and the WAAFI gateway. */
export default function PaymentSettings() {
    const [tab, setTab] = useState<Tab>("accounts");
    const ledger = useLedger();
    return <div className="set-page">
        <SettingsTabs tabs={TABS} active={tab} onChange={setTab}/>
        {tab === "accounts" ? <AccountsTab ledger={ledger}/> : tab === "transfer" ? <TransferTab ledger={ledger}/> : tab === "income" ? <IncomeTab ledger={ledger}/> : <WaafiTab ledger={ledger}/>}
    </div>;
}
