import { FormEvent, useRef, useState } from "react";
import Icon from "../../components/Icon";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import { Actor, Scheme, describeValue, saveScheme, usePricing } from "../../lib/pricing";
import { SettingsHead, Toggle } from "../settings/settingsKit";
import { report, scope } from "./shared";
import SchemeFormModal, { EMPTY_SCHEME, SchemeForm } from "./SchemeFormModal";

/** Discount & scholarship rules. */
export default function SchemesTab({ actor }: { actor: Actor }) {
    const pricing = usePricing();
    const view = useRef<Scheme[]>([]);
    const [editing, setEditing] = useState<Scheme | null>(null);
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState<SchemeForm>(EMPTY_SCHEME);
    const inUse = (id: string) => pricing.awards.filter(a => a.schemeId === id && a.status === "Active").length;
    const openForm = (scheme: Scheme | null) => {
        setEditing(scheme);
        setForm(scheme
            ? { name: scheme.name, type: scheme.type, mode: scheme.mode, value: String(scheme.value), appliesTo: scheme.appliesTo, status: scheme.status }
            : EMPTY_SCHEME);
        setOpen(true);
    };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        void report(
            saveScheme(actor, { id: editing?.id, name: form.name, type: form.type, mode: form.mode, value: Number(form.value), appliesTo: form.appliesTo, status: form.status }),
            editing ? "Discount updated" : "Discount added",
        ).then(error => { if (!error) setOpen(false); });
    };
    const columns: Column<Scheme>[] = [
        { key: "name", header: "Name", render: s => <b className="text-title">{s.name}</b> },
        { key: "type", header: "Type" },
        { key: "mode", header: "Calculation", value: s => s.mode },
        { key: "value", header: "Value", value: s => describeValue(s.mode, s.value) },
        { key: "appliesTo", header: "Applies To", value: s => scope(s.appliesTo) },
        { key: "students", header: "Students", value: s => inUse(s.id) },
        {
            key: "status", header: "Status", render: s => <Toggle
                on={s.status === "Active"}
                disabled={!actor.canConfigure}
                label={`${s.name} active`}
                onChange={on => report(saveScheme(actor, { ...s, status: on ? "Active" : "Inactive" }), on ? "Discount activated" : "Discount deactivated")}
            />,
        },
    ];
    return <>
        <SettingsHead title="Discounts & Scholarships" subtitle="" sheet={() => sheetFromColumns(columns, view.current)}>
            {actor.canConfigure && <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Discount</button>}
        </SettingsHead>
        <DataTable
            rows={pricing.schemes}
            columns={columns}
            title="Discounts & Scholarships"
            viewRef={view}
            selectable={false}
            actions={s => actor.canConfigure ? <button title="Edit" onClick={() => openForm(s)}><Icon name="edit" size={15}/></button> : null}
        />
        <SchemeFormModal open={open} editing={!!editing} form={form} setForm={setForm} onClose={() => setOpen(false)} onSubmit={submit}/>
    </>;
}
