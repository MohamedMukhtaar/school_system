import { FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../../components/Icon";
import DeleteDialog from "../../../components/DeleteDialog";
import DataTable, { Column, sheetFromColumns } from "../../../components/DataTable";
import { attempt } from "../../../lib/remote";
import { SettingsHead, longDate, money, todayIso } from "../settingsKit";
import { INCOME_CATEGORIES, Income, accountLabel, accountStore, incomeStore } from "../settingsData";
import { Ledger } from "./shared";
import IncomeFormModal, { IncomeForm } from "./IncomeFormModal";

/** Other Income: money received outside student fees (donations, sales …). */
export default function IncomeTab({ ledger }: { ledger: Ledger }) {
    const { accounts, incomes, balance } = ledger;
    const [busy, setBusy] = useState(false);
    const view = useRef<Income[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [category, setCategory] = useState("");
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState<IncomeForm>({ accountId: "", category: "", amount: "", date: todayIso(), description: "" });
    const [deleting, setDeleting] = useState<Income | null>(null);
    const byId = (id: string) => accounts.find(a => a.id === id);
    const active = accounts.filter(a => a.status);
    const amount = Number(form.amount);

    const openNew = () => {
        setForm({ accountId: "", category: "", amount: "", date: todayIso(), description: "" });
        setOpen(true);
    };
    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        if (!(amount > 0)) return void toast.error("Enter an amount greater than zero");
        setBusy(true);
        const ok = await attempt(
            () => incomeStore.create({ date: form.date, accountId: form.accountId, category: form.category, amount: Math.round(amount * 100) / 100, description: form.description.trim() }),
            "Income recorded",
        );
        setBusy(false);
        if (ok) { setOpen(false); void accountStore.load(true); }
    };
    const removalProblem = (i: Income) => {
        const account = byId(i.accountId);
        return account && balance(account) - i.amount < -1e-9 ? `Part of this income has already been transferred out of ${accountLabel(account)}.` : null;
    };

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
        <SettingsHead
            title="Other Income"
            subtitle="Record income that does not come from student fees"
            sheet={() => sheetFromColumns(columns, view.current)}
            onRefresh={() => void incomeStore.load(true).then(() => toast.success("Income refreshed"))}
            collapsed={collapsed}
            onCollapse={() => setCollapsed(!collapsed)}
        >
            <button className="btn btn-primary" disabled={!active.length} onClick={openNew}><Icon name="plus" size={16}/> Add Income</button>
        </SettingsHead>
        {!collapsed && <DataTable
            rows={rows}
            columns={columns}
            title="Other Income"
            viewRef={view}
            emptyText="No other income recorded."
            searchPlaceholder="Search income"
            filters={
                <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Category">
                    <option value="">All categories</option>
                    {INCOME_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
            }
            footer={rows.length ? <tr className="set-total"><td colSpan={5}>Total</td><td>{money(total)}</td><td colSpan={3}/></tr> : undefined}
            actions={i => <button title="Delete" className="danger" onClick={() => setDeleting(i)}><Icon name="delete" size={15}/></button>}
        />}
        <IncomeFormModal
            open={open}
            form={form}
            setForm={setForm}
            onClose={() => setOpen(false)}
            onSubmit={save}
            active={active}
            canSave={!busy && !!form.accountId && !!form.category && amount > 0}
        />
        <DeleteDialog
            open={!!deleting}
            onClose={() => setDeleting(null)}
            title="Delete Income"
            message={`Are you sure you want to delete ${deleting?.ref || "this income"}?`}
            blocked={deleting ? removalProblem(deleting) : null}
            onDelete={async reason => {
                if (!deleting) return;
                if (await attempt(() => incomeStore.update({ ...deleting, status: "cancelled", reason }), "Income cancelled")) {
                    setDeleting(null);
                    void accountStore.load(true);
                }
            }}
        />
    </>;
}
