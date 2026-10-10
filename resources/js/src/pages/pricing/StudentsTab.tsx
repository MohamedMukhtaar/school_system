import { FormEvent, useRef, useState } from "react";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import { useDb } from "../../lib/schoolData";
import { Actor, Award, ValueMode, assignDiscount, describeValue, endDiscount, usePricing } from "../../lib/pricing";
import { SettingsHead, Tag, longDate, todayIso } from "../settings/settingsKit";
import { report, scope } from "./shared";
import AwardFormModal, { AwardForm } from "./AwardFormModal";

/** Student discounts: who receives which discount / scholarship. */
export default function StudentsTab({ actor }: { actor: Actor }) {
    const pricing = usePricing();
    const { db } = useDb();
    const view = useRef<Award[]>([]);
    const [status, setStatus] = useState("Active");
    const [open, setOpen] = useState(false);
    const [ending, setEnding] = useState<Award | null>(null);
    const blank = (): AwardForm => ({
        studentId: "", schemeId: "", mode: "Percentage" as ValueMode, value: "",
        linkedStaffId: "", startDate: todayIso(), endDate: "", note: "",
    });
    const [form, setForm] = useState(blank);

    const student = (id: string) => db.students.find(s => s.id === id);
    const className = (id: string) => db.classes.find(c => c.id === student(id)?.classId)?.name || "—";
    const schemeOf = (id: string) => pricing.schemes.find(s => s.id === id);

    const openNew = () => { const next = blank(); setForm({ ...next, mode: schemeOf(next.schemeId)?.mode || "Percentage" }); setOpen(true); };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        void report(assignDiscount(actor, {
            studentId: form.studentId, schemeId: form.schemeId, mode: form.mode, value: form.value === "" ? undefined : Number(form.value),
            linkedStaffId: form.linkedStaffId, startDate: form.startDate, endDate: form.endDate, note: form.note,
        }), "Discount given")
            .then(error => { if (!error) { setOpen(false); setStatus("Active"); } });
    };
    const confirmEnd = () => {
        if (!ending) return;
        void report(endDiscount(actor, ending.id), "Discount ended").then(error => { if (!error) setEnding(null); });
    };

    const rows = pricing.awards.filter(a => !status || a.status === status);
    const columns: Column<Award>[] = [
        { key: "id", header: "Ref" },
        { key: "student", header: "Student", value: a => student(a.studentId)?.name || a.studentId, render: a => <b className="text-title">{student(a.studentId)?.name || a.studentId}</b> },
        { key: "class", header: "Class", value: a => className(a.studentId) },
        { key: "discount", header: "Discount", value: a => schemeOf(a.schemeId)?.name || a.type },
        { key: "value", header: "Value", value: a => describeValue(a.mode, a.value) },
        { key: "appliesTo", header: "Applies To", value: a => scope(a.appliesTo) },
        { key: "from", header: "From", value: a => a.startDate, render: a => longDate(a.startDate) },
        { key: "to", header: "To", value: a => a.endDate, render: a => a.endDate ? longDate(a.endDate) : "—" },
        { key: "assignedBy", header: "Given By" },
        { key: "status", header: "Status", render: a => <Tag value={a.status.toUpperCase()}/> },
    ];

    return <>
        <SettingsHead title="Student Discounts" subtitle="" sheet={() => sheetFromColumns(columns, view.current)}>
            {actor.canAssign && <button className="btn btn-primary" onClick={openNew}><Icon name="plus" size={16}/> Give Discount</button>}
        </SettingsHead>
        <DataTable
            rows={rows}
            columns={columns}
            title="Student Discounts"
            viewRef={view}
            selectable={false}
            searchPlaceholder="Search student or discount"
            emptyText="No student discounts."
            filters={
                <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Status">
                    <option value="">All</option>
                    <option>Active</option>
                    <option>Ended</option>
                </select>
            }
            actions={a => actor.canAssign && a.status === "Active"
                ? <button title="End discount" className="danger" onClick={() => setEnding(a)}><Icon name="close" size={15}/></button>
                : null}
        />

        <AwardFormModal open={open} form={form} setForm={setForm} onClose={() => setOpen(false)} onSubmit={submit}/>

        <Modal
            variant="confirm"
            open={!!ending}
            onClose={() => setEnding(null)}
            title="End Discount"
            subtitle={ending ? `Stop ${schemeOf(ending.schemeId)?.name || ending.type} for ${student(ending.studentId)?.name || ""} from today?` : ""}
            footer={<>
                <button className="btn btn-cancel" onClick={() => setEnding(null)}>Cancel</button>
                <button className="btn btn-delete-confirm" onClick={confirmEnd}>End Discount</button>
            </>}
        ><></></Modal>
    </>;
}
