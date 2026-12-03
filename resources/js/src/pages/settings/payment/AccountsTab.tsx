import { FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../../components/Icon";
import DeleteDialog from "../../../components/DeleteDialog";
import DataTable, { Column, sheetFromColumns } from "../../../components/DataTable";
import { attempt } from "../../../lib/remote";
import { SettingsHead, Toggle, longDate, money } from "../settingsKit";
import { Account, accountStore } from "../settingsData";
import { Ledger } from "./shared";
import AccountFormModal, { EMPTY_ACCOUNT } from "./AccountFormModal";

/** Accounts: the school's bank / wallet accounts with live balances. */
export default function AccountsTab({ ledger }: { ledger: Ledger }) {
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
        if (accounts.some(a => a.id !== editing?.id && a.number === number && a.institution.toLowerCase() === form.institution.trim().toLowerCase())) {
            return void toast.error("This account already exists");
        }
        const values = { number, type: form.type, institution: form.institution.trim(), opening };
        setBusy(true);
        const ok = await attempt(
            () => editing ? accountStore.update({ ...editing, ...values }) : accountStore.create({ ...values, status: true }),
            editing ? "Account updated" : "Account added",
        );
        setBusy(false);
        if (ok) setOpen(false);
    };
    const toggleStatus = (a: Account, next: boolean) => {
        if (!next && waafi.enabled && waafi.accountId === a.id) {
            return void toast.error("This account receives WAAFI payments — disable WAAFI or pick another account first");
        }
        void attempt(() => accountStore.update({ ...a, status: next }), next ? "Account activated" : "Account deactivated");
    };
    const deleteBlock = (a: Account) => used(a)
        ? "This account has transfers or income recorded against it. Deactivate it instead."
        : waafi.accountId === a.id ? "This account receives WAAFI payments. Choose another receiving account first." : null;

    const columns: Column<Account>[] = [
        { key: "id", header: "ID" },
        { key: "number", header: "Account No" },
        { key: "type", header: "Type" },
        { key: "institution", header: "Institution" },
        { key: "opening", header: "Opening Balance", value: a => a.opening, render: a => money(a.opening) },
        { key: "balance", header: "Balance", value: a => balance(a), render: a => <b className="text-title">{money(balance(a))}</b> },
        { key: "createdAt", header: "Datetime", render: a => longDate(a.createdAt) },
        {
            key: "status", header: "Status", value: a => a.status ? "Active" : "Inactive",
            render: a => <Toggle on={a.status} label={`Account ${a.number} active`} onChange={next => toggleStatus(a, next)}/>,
        },
        { key: "user", header: "User" },
    ];
    const rows = accounts.filter(a => !status || (status === "Active") === a.status);

    return <>
        <SettingsHead
            title="Bank Accounts"
            subtitle="Manage your Accounts List"
            sheet={() => sheetFromColumns(columns, view.current)}
            onDownload
            onRefresh={() => void accountStore.load(true).then(() => toast.success("Accounts refreshed"))}
            collapsed={collapsed}
            onCollapse={() => setCollapsed(!collapsed)}
        >
            <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Account</button>
        </SettingsHead>
        {!collapsed && <DataTable
            rows={rows}
            columns={columns}
            title="Bank Accounts"
            viewRef={view}
            filters={
                <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Status">
                    <option value="">Status</option>
                    <option>Active</option>
                    <option>Inactive</option>
                </select>
            }
            actions={a => <>
                <button title="Edit" onClick={() => openForm(a)}><Icon name="edit" size={15}/></button>
                <button title="Delete" className="danger" onClick={() => setDeleting(a)}><Icon name="delete" size={15}/></button>
            </>}
        />}
        <AccountFormModal
            open={open}
            editing={!!editing}
            form={form}
            setForm={setForm}
            onClose={() => setOpen(false)}
            onSubmit={save}
            canSave={dirty && !busy}
            openingLocked={!!editing && used(editing)}
            balance={editing ? balance(editing) : 0}
            createdAt={editing ? editing.createdAt : new Date().toISOString()}
        />
        <DeleteDialog
            open={!!deleting}
            onClose={() => setDeleting(null)}
            title="Delete Account"
            message={`Are you sure you want to delete account ${deleting?.number || ""}?`}
            blocked={deleting ? deleteBlock(deleting) : null}
            onDelete={async reason => {
                if (!deleting) return;
                if (await attempt(() => accountStore.remove(deleting.id, reason), "Account deleted")) setDeleting(null);
            }}
        />
    </>;
}
