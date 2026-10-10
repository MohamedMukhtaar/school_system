import { FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../../components/Icon";
import DeleteDialog from "../../../components/DeleteDialog";
import DataTable, { Column, sheetFromColumns } from "../../../components/DataTable";
import { attempt } from "../../../lib/remote";
import { SettingsHead, longDate, money, todayIso } from "../settingsKit";
import { Transfer, accountLabel, accountStore, transferStore } from "../settingsData";
import { Ledger } from "./shared";
import TransferFormModal, { TransferForm } from "./TransferFormModal";

/** Money Transfer: moves funds between school accounts; a transfer can be reversed. */
export default function TransferTab({ ledger }: { ledger: Ledger }) {
    const { accounts, transfers, balance } = ledger;
    const [busy, setBusy] = useState(false);
    const view = useRef<Transfer[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState<TransferForm>({ fromId: "", toId: "", amount: "", date: todayIso(), note: "" });
    const [deleting, setDeleting] = useState<Transfer | null>(null);
    const byId = (id: string) => accounts.find(a => a.id === id);
    const active = accounts.filter(a => a.status);
    const from = byId(form.fromId);
    const available = from ? balance(from) : 0;
    const amount = Number(form.amount);

    const openNew = () => {
        setForm({ fromId: "", toId: "", amount: "", date: todayIso(), note: "" });
        setOpen(true);
    };
    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        if (form.fromId === form.toId) return void toast.error("Choose two different accounts");
        if (!(amount > 0)) return void toast.error("Enter an amount greater than zero");
        if (amount > available + 1e-9) return void toast.error(`Only ${money(available)} is available in the source account`);
        setBusy(true);
        // the server gives the transfer its reference (TRF-0001 …) and updates both balances
        const ok = await attempt(
            () => transferStore.create({ date: form.date, fromId: form.fromId, toId: form.toId, amount: Math.round(amount * 100) / 100, note: form.note.trim() }),
            "Transfer recorded",
        );
        setBusy(false);
        if (ok) { setOpen(false); void accountStore.load(true); }
    };
    // undoing a transfer must not leave the destination account negative
    const reversalProblem = (t: Transfer) => {
        const to = byId(t.toId);
        return to && balance(to) - t.amount < -1e-9 ? `Reversing this transfer would leave ${accountLabel(to)} below zero.` : null;
    };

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
        <SettingsHead
            title="Money Transfer"
            subtitle="Move funds between school accounts"
            sheet={() => sheetFromColumns(columns, view.current)}
            onRefresh={() => void transferStore.load(true).then(() => toast.success("Transfers refreshed"))}
            collapsed={collapsed}
            onCollapse={() => setCollapsed(!collapsed)}
        >
            <button
                className="btn btn-primary"
                disabled={active.length < 2}
                title={active.length < 2 ? "Add at least two active accounts" : undefined}
                onClick={openNew}
            ><Icon name="plus" size={16}/> New Transfer</button>
        </SettingsHead>
        {!collapsed && <DataTable
            rows={transfers}
            columns={columns}
            title="Money Transfer"
            viewRef={view}
            emptyText="No transfers yet."
            searchPlaceholder="Search transfers"
            actions={t => <button title="Reverse transfer" className="danger" onClick={() => setDeleting(t)}><Icon name="delete" size={15}/></button>}
        />}
        <TransferFormModal
            open={open}
            form={form}
            setForm={setForm}
            onClose={() => setOpen(false)}
            onSubmit={save}
            active={active}
            available={available}
            canSave={!busy && !!form.fromId && !!form.toId && amount > 0}
        />
        <DeleteDialog
            open={!!deleting}
            onClose={() => setDeleting(null)}
            title="Reverse Transfer"
            message={`Reverse ${deleting?.ref || "this transfer"} and return ${money(deleting?.amount || 0)} to the source account?`}
            blocked={deleting ? reversalProblem(deleting) : null}
            onDelete={async reason => {
                if (!deleting) return;
                if (await attempt(() => transferStore.update({ ...deleting, status: "reversed", reason }), "Transfer reversed")) {
                    setDeleting(null);
                    void accountStore.load(true);
                }
            }}
        />
    </>;
}
