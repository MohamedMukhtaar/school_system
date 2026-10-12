import { FormEvent } from "react";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import { DAYS, PERIODS, Rec, SchoolClass, Slot, Teacher } from "../../lib/schoolData";
import { teachable } from "./helpers";

type Props = {
    form: Slot | null;
    setForm: (slot: Slot | null) => void;
    isNew: boolean;
    formBase: string;
    conflicts: string[];
    warnings: string[];
    onSave: (event: FormEvent) => void;
    onRemove: () => void;
    /** Permissions: create / edit timetable (save button) and delete timetable (remove button). */
    canSave: boolean;
    canDelete: boolean;
    classes: SchoolClass[];
    teachers: Teacher[];
    teacherClasses: Rec[];
    activeClasses: SchoolClass[];
    activeTeachers: Teacher[];
    subjects: string[];
    rooms: string[];
};

/** Add / edit one timetable period; conflicts and load warnings update as the form changes. */
export default function SlotEditorModal(props: Props) {
    const { form, setForm, isNew, formBase, conflicts, onRemove, canSave, canDelete } = props;
    const close = () => setForm(null);
    const complete = !!form?.classId && !!form.day && form.period >= 0 && !!form.subject && !!form.teacherId;

    const footer = <>
        {!isNew && canDelete && <button className="btn btn-danger" style={{ marginRight: "auto" }} onClick={onRemove}><Icon name="delete" size={14}/> Remove</button>}
        <button className="btn btn-cancel" onClick={close}>Cancel</button>
        {canSave && <button className="btn btn-primary" form="slot-form" disabled={!complete || conflicts.length > 0 || (!isNew && JSON.stringify(form) === formBase)}>
            {isNew ? "Validate & Add" : "Save Changes"}
        </button>}
    </>;

    return <Modal
        open={!!form}
        onClose={close}
        title={isNew ? "Add Period" : "Edit Period"}
        subtitle="Conflicts are checked as you edit"
        size="wide"
        footer={footer}
    >
        {form && <SlotForm {...props} form={form}/>}
    </Modal>;
}

function SlotForm({ form, setForm, conflicts, warnings, onSave, teacherClasses, activeClasses, activeTeachers, subjects, rooms }: Props & { form: Slot }) {
    const selectedClass = activeClasses.find(item => item.id === form.classId);
    const availablePeriods = teachable.filter(period => !period.shift || period.shift === selectedClass?.shift);
    const assignedTeacherIds = new Set(teacherClasses
        .filter(item => item.status !== "Inactive" && item.academicYear === form.academicYear && item.classId === form.classId && item.subject === form.subject)
        .map(item => String(item.teacherId)));
    const assignedSubjects = [...new Set(teacherClasses
        .filter(item => item.status !== "Inactive" && item.academicYear === form.academicYear && item.classId === form.classId)
        .map(item => String(item.subject)))]
        .filter(subject => subjects.includes(subject));
    const assignedTeachers = activeTeachers.filter(teacher => assignedTeacherIds.has(teacher.id));
    const changeSubject = (subject: string) => setForm({
        ...form,
        subject,
        teacherId: "",
    });

    return <form id="slot-form" className="form-grid clean-form" onSubmit={onSave}>
        <label className="field">
            <span>Class <i>*</i></span>
            <select required value={form.classId} onChange={e => {
                const classId = e.target.value;
                setForm({
                    ...form,
                    classId,
                    subject: "",
                    period: -1,
                    startTime: "",
                    endTime: "",
                    teacherId: "",
                    room: activeClasses.find(item => item.id === classId)?.room || "",
                });
            }}>
                <option value="" disabled>Select class</option>
                {activeClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
        </label>
        <label className="field">
            <span>Subject <i>*</i></span>
            <select required disabled={!form.classId} value={form.subject} onChange={e => changeSubject(e.target.value)}>
                <option value="" disabled>{!form.classId ? "Select class first" : assignedSubjects.length ? "Select assigned subject" : "No subjects assigned in Teacher Classes"}</option>
                {assignedSubjects.map(s => <option key={s}>{s}</option>)}
            </select>
        </label>
        <label className="field">
            <span>Day <i>*</i></span>
            <select required value={form.day} onChange={e => setForm({ ...form, day: e.target.value })}>
                <option value="" disabled>Select day</option>
                {DAYS.map(d => <option key={d}>{d}</option>)}
            </select>
        </label>
        <label className="field">
            <span>Period <i>*</i></span>
            <select required value={form.period} onChange={e => {
                const period = Number(e.target.value);
                // Extract the two clock values instead of depending on the visual dash character.
                const [startTime = "", endTime = ""] = String(PERIODS[period]?.time || "").match(/\d{1,2}:\d{2}/g) || [];
                setForm({ ...form, period, startTime, endTime });
            }}>
                <option value={-1} disabled>Select period</option>
                {availablePeriods.map(p => <option key={p.index} value={p.index}>{p.label} · {p.time}</option>)}
            </select>
        </label>
        <label className="field">
            <span>Start Time <i>*</i></span>
            <input required readOnly type="time" value={form.startTime || ""}/>
        </label>
        <label className="field">
            <span>End Time <i>*</i></span>
            <input required readOnly type="time" value={form.endTime || ""}/>
        </label>
        <label className="field">
            <span>Teacher <i>*</i></span>
            <select required disabled={!form.classId || !form.subject} value={form.teacherId} onChange={e => setForm({ ...form, teacherId: e.target.value })}>
                <option value="">{!form.classId || !form.subject ? "Select class and subject first" : assignedTeachers.length ? "Select assigned teacher" : "No teacher assigned in Teacher Classes"}</option>
                {assignedTeachers.map(t => <option key={t.id} value={t.id}>{t.name} · {t.subject}</option>)}
            </select>
        </label>
        <label className="field">
            <span>Room</span>
            <select value={form.room} onChange={e => setForm({ ...form, room: e.target.value })}>
                <option value="">Select room</option>
                {rooms.map(r => <option key={r}>{r}</option>)}
            </select>
        </label>
        <div className="full slot-checks">
            {conflicts.map(c => <div key={c} className="conflict-alert"><Icon name="alert" size={15}/> {c}</div>)}
            {!!form.classId && !!form.day && form.period >= 0 && !!form.subject && !!form.teacherId && !conflicts.length && <div className="conflict-ok">
                <Icon name="check" size={15}/> No teacher, room or class conflicts for {form.day}, {PERIODS[form.period]?.label}.
            </div>}
            {warnings.map(w => <div key={w} className="conflict-warn"><Icon name="alert" size={15}/> {w}</div>)}
        </div>
    </form>;
}
