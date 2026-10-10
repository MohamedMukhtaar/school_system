import { FormEvent, useState } from "react";
import Icon from "../../components/Icon";
import DataTable, { Column } from "../../components/DataTable";
import { Actor, TaxRule, saveTax, usePricing } from "../../lib/pricing";
import { SettingsHead, Toggle } from "../settings/settingsKit";
import { report, scope } from "./shared";
import TaxFormModal, { TaxForm, emptyTax } from "./TaxFormModal";
import DiscountLimitsCard from "./DiscountLimitsCard";

/** Tax rules plus the discount limits policy. */
export default function TaxTab({ actor }: { actor: Actor }) {
    const pricing = usePricing();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<TaxRule | null>(null);
    const [form, setForm] = useState<TaxForm>(emptyTax);
    const openForm = (rule: TaxRule | null) => {
        setEditing(rule);
        setForm(rule ? { name: rule.name, rate: String(rule.rate), mode: rule.mode, appliesTo: rule.appliesTo, status: rule.status } : emptyTax());
        setOpen(true);
    };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        void report(
            saveTax(actor, { id: editing?.id, name: form.name, rate: Number(form.rate), mode: form.mode, appliesTo: form.appliesTo, status: form.status }),
            editing ? "Tax updated" : "Tax added",
        ).then(error => { if (!error) setOpen(false); });
    };
    const columns: Column<TaxRule>[] = [
        { key: "name", header: "Tax", render: t => <b className="text-title">{t.name}</b> },
        { key: "rate", header: "Rate", value: t => `${t.rate}%` },
        { key: "mode", header: "Calculation", value: t => t.mode === "Exclusive" ? "Added to fee" : "Included in fee" },
        { key: "appliesTo", header: "Applies To", value: t => scope(t.appliesTo) },
        {
            key: "status", header: "Status", render: t => <Toggle
                on={t.status === "Active"}
                disabled={!actor.canConfigure}
                label={`${t.name} active`}
                onChange={on => report(saveTax(actor, { ...t, status: on ? "Active" : "Inactive" }), on ? "Tax activated" : "Tax deactivated")}
            />,
        },
    ];
    return <>
        <SettingsHead title="Tax" subtitle="">
            {actor.canConfigure && <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Tax</button>}
        </SettingsHead>
        <DataTable
            rows={pricing.taxes}
            columns={columns}
            title="Tax"
            selectable={false}
            emptyText="No tax added."
            actions={t => actor.canConfigure ? <button title="Edit" onClick={() => openForm(t)}><Icon name="edit" size={15}/></button> : null}
        />

        <DiscountLimitsCard actor={actor}/>

        <TaxFormModal open={open} editing={!!editing} form={form} setForm={setForm} onClose={() => setOpen(false)} onSubmit={submit}/>
    </>;
}
