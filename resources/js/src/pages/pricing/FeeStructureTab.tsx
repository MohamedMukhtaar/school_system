import { FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { settle } from "../../lib/remote";
import Icon from "../../components/Icon";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import DeleteDialog from "../../components/DeleteDialog";
import { ACADEMIC_YEAR, collectionApi, useDb } from "../../lib/schoolData";
import { Actor } from "../../lib/pricing";
import { SettingsHead, Tag, money } from "../settings/settingsKit";
import FeeFormModal, { EMPTY_FEE, FeeRow } from "./FeeFormModal";

/** Fee structure: one price list per level. */
export default function FeeStructureTab({ actor }: { actor: Actor }) {
    const { db } = useDb();
    const view = useRef<FeeRow[]>([]);
    const [level, setLevel] = useState("");
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<FeeRow | null>(null);
    const [deleting, setDeleting] = useState<FeeRow | null>(null);
    const [form, setForm] = useState(EMPTY_FEE);
    const levels = db.levels.map(l => String(l.name));
    const stages = db.stages.filter(s => s.status !== "Inactive").map(s => String(s.name));
    const years = db.academicYears.map(y => String(y.id));
    const rows: FeeRow[] = db.feeStructure.map(f => ({
        id: f.id,
        name: String(f.name),
        level: String(f.level),
        academicYear: String(f.academicYear || ""),
        amount: Number(f.amount) || 0,
        frequency: String(f.frequency || ""),
        required: String(f.required || "Yes"),
        status: String(f.status || "Active"),
    }));
    const shown = rows.filter(r => !level || r.level === level);
    // Monthly recurring amount for one student; termly/yearly/one-time fees are kept out of this monthly summary.
    const monthlyTotal = (lvl: string) => rows
        .filter(r => r.level === lvl && r.frequency === "Monthly" && r.required === "Yes" && r.status === "Active" && r.academicYear === ACADEMIC_YEAR)
        .reduce((a, r) => a + r.amount, 0);

    const openForm = (row: FeeRow | null) => {
        setEditing(row);
        setForm(row
            ? { name: row.name, targetType: "Level", stage: "", level: row.level, academicYear: row.academicYear || ACADEMIC_YEAR, amount: String(row.amount), frequency: row.frequency, required: row.required, status: row.status }
            : { ...EMPTY_FEE });
        setOpen(true);
    };
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!actor.canConfigure) return void toast.error("You are not allowed to change fees");
        const name = form.name.trim(), amount = Number(form.amount);
        const targetLevels = form.targetType === "All Levels" ? levels
            : form.targetType === "Stage" ? db.levels.filter(l => l.stage === form.stage).map(l => String(l.name))
            : [form.level].filter(Boolean);
        if (!name || (form.targetType === "Stage" && !form.stage) || (form.targetType === "Level" && !form.level)) return void toast.error(`Fee name and ${form.targetType.toLowerCase()} are required`);
        if (!targetLevels.length) return void toast.error(form.targetType === "Stage" ? `No levels belong to ${form.stage}. Add levels to this stage first.` : "Add at least one level first.");
        if (!(amount >= 0) || form.amount === "") return void toast.error("Enter a valid amount");
        const duplicates = targetLevels.filter(target => rows.some(r => r.id !== editing?.id && r.name.toLowerCase() === name.toLowerCase() && r.level === target && r.academicYear === form.academicYear));
        if (duplicates.length) {
            return void toast.error(`${name} already exists for ${duplicates.join(", ")} in ${form.academicYear}`);
        }
        const api = collectionApi("feeStructure");
        if (editing) {
            const record = { name, level: targetLevels[0], academicYear: form.academicYear, amount, frequency: form.frequency, required: form.required, status: form.status };
            if (!await settle(api.update({ ...db.feeStructure.find(f => f.id === editing.id)!, ...record }), "Fee updated")) return;
        } else {
            const batch = Date.now();
            const records = targetLevels.map((target, index) => ({ id: `FEE-${batch}-${index}`, name, level: target, academicYear: form.academicYear, amount, frequency: form.frequency, required: form.required, status: form.status }));
            if (!await settle(api.upsertMany(records), form.targetType === "Level" ? "Fee added" : `Fee added to ${records.length} levels`)) return;
        }
        setOpen(false);
    };
    const used = (row: FeeRow) => db.feePayments.some(p => p.feeType === row.name
        && db.classes.find(c => c.id === db.students.find(s => s.id === p.studentId)?.classId)?.level === row.level);

    const columns: Column<FeeRow>[] = [
        { key: "level", header: "Level", render: r => <b className="text-title">{r.level}</b> },
        { key: "name", header: "Fee" },
        { key: "amount", header: "Amount", align: "right", value: r => r.amount, render: r => money(r.amount) },
        { key: "frequency", header: "Frequency" },
        { key: "required", header: "Mandatory" },
        { key: "academicYear", header: "Academic Year" },
        { key: "status", header: "Status", render: r => <Tag value={r.status.toUpperCase()}/> },
    ];
    return <>
        <SettingsHead title="Fee Structure" subtitle="" sheet={() => sheetFromColumns(columns, view.current)}>
            {actor.canConfigure && <button className="btn btn-primary" onClick={() => openForm(null)}><Icon name="plus" size={16}/> Add Fee</button>}
        </SettingsHead>
        <div className="pe-levels">
            {levels.map(l => (
                <button key={l} type="button" className={level === l ? "active" : ""} onClick={() => setLevel(level === l ? "" : l)}>
                    <b>{l}</b>
                    <span>{money(monthlyTotal(l))} / month</span>
                </button>
            ))}
        </div>
        <DataTable
            rows={shown}
            columns={columns}
            title="Fee Structure"
            viewRef={view}
            selectable={false}
            searchPlaceholder="Search fees"
            initialSort={{ key: "level", dir: "asc" }}
            filters={
                <select value={level} onChange={e => setLevel(e.target.value)} aria-label="Level">
                    <option value="">All levels</option>
                    {levels.map(l => <option key={l}>{l}</option>)}
                </select>
            }
            actions={r => actor.canConfigure ? <>
                <button title="Edit" onClick={() => openForm(r)}><Icon name="edit" size={15}/></button>
                <button title="Delete" className="danger" onClick={() => setDeleting(r)}><Icon name="delete" size={15}/></button>
            </> : null}
        />
        <FeeFormModal
            open={open}
            editing={!!editing}
            form={form}
            setForm={setForm}
            onClose={() => setOpen(false)}
            onSubmit={submit}
            names={[...new Set(rows.map(r => r.name))]}
            levels={levels}
            stages={stages}
            years={years}
        />
        <DeleteDialog
            open={!!deleting}
            onClose={() => setDeleting(null)}
            title="Delete Fee"
            message={`Delete ${deleting?.name || "this fee"} for ${deleting?.level || ""}?`}
            blocked={deleting && used(deleting) ? "Payments have been received for this fee. Set it to Inactive instead." : null}
            onDelete={async reason => {
                if (!deleting) return;
                if (await settle(collectionApi("feeStructure").removeMany([deleting.id], reason), "Fee deleted")) setDeleting(null);
            }}
        />
    </>;
}
