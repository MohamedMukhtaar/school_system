import { FormEvent, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { settle } from "../../lib/remote";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import PageHead from "../../components/PageHead";
import DataTable from "../../components/DataTable";
import { ExportFormat } from "../../lib/spreadsheet";
import { ACADEMIC_YEAR, buildTimetable, collectionApi, DAYS, PERIODS, Slot, SUBJECT_ROOMS, useCollection, useSubjects } from "../../lib/schoolData";
import { findConflicts, Mode, slotWarnings, teachable } from "./helpers";
import { buildWorkload, workloadColumns } from "./workload";
import { exportAllClassTimetables, exportTimetableView } from "./exports";
import TimetableGrid from "./TimetableGrid";
import SlotEditorModal from "./SlotEditorModal";
import TimetableImportModal from "./TimetableImportModal";
import { SettingsTabs } from "../settings/settingsKit";
import { usePermission } from "../../hooks/usePermission";
import { useSelector } from "react-redux";
import type { IRootState } from "../../store";

const TABS: { id: Mode; label: string }[] = [
    { id: "class", label: "Class Timetable" }, { id: "teacher", label: "Teacher Timetable" },
    { id: "master", label: "Daily Master View" }, { id: "workload", label: "Teacher Workload" },
];

export default function Timetable() {
    const { pathname } = useLocation();
    return <TimetablePage key={pathname} pathname={pathname}/>;
}

function TimetablePage({ pathname }: { pathname: string }) {
    const [slots] = useCollection("timetable");
    const [classes] = useCollection("classes");
    const [teachers] = useCollection("teachers");
    const [teacherClasses] = useCollection("subjectClasses");
    const [subjectRows] = useCollection("subjects");
    const [terms] = useCollection("terms");
    const subjects = useSubjects();
    const api = collectionApi("timetable");
    const user = useSelector((state: IRootState) => state.auth.user);
    const linkedTeacher = teachers.find(person => String(person.userId || "") === String(user?.id || ""));
    const { hasPermission } = usePermission();
    const isTeacherUser = hasPermission("view teacher portal") && !!linkedTeacher;
    const canCreate = hasPermission("create timetable");
    const canEdit = hasPermission("edit timetable");
    const canDelete = hasPermission("delete timetable");
    const academicYear = ACADEMIC_YEAR || String(classes.find(c => c.status === "Active")?.academicYear || "");
    const currentTerm = terms.find(term => term.academicYear === academicYear && term.isCurrent === "Yes");
    const currentTermId = String(currentTerm?.id || "");
    const activeClasses = classes.filter(c => c.status === "Active" && (!academicYear || c.academicYear === academicYear));
    const activeTeachers = teachers.filter(t => t.status === "Active" && (!isTeacherUser || t.id === linkedTeacher?.id));
    const [mode, setMode] = useState<Mode>(pathname.includes("teacher") ? "teacher" : "class");
    const [classId, setClassId] = useState("");
    const [teacherId, setTeacherId] = useState(linkedTeacher?.id || "");
    const [day, setDay] = useState("");
    const [search, setSearch] = useState("");
    const [form, setForm] = useState<Slot | null>(null);
    const [isNew, setIsNew] = useState(true);
    const [formBase, setFormBase] = useState("");
    const [importOpen, setImportOpen] = useState(false);
    const [regenerate, setRegenerate] = useState(false);

    const className = (id: string) => classes.find(c => c.id === id)?.name || id;
    const teacher = (id: string) => teachers.find(t => t.id === id);
    const [roomRows] = useCollection("rooms");
    const rooms = useMemo(() => roomRows.filter(r => r.status !== "Inactive").map(r => String(r.name)), [roomRows]);
    const yearSlots = slots.filter(s => (!academicYear || s.academicYear === academicYear) && (!currentTermId || s.term === currentTermId));
    const searchText = search.trim().toLowerCase();
    const matchingClasses = activeClasses.filter(c => {
        if (!searchText) return true;
        if (`${c.name} ${c.id} ${c.level || ""} ${c.section || ""}`.toLowerCase().includes(searchText)) return true;
        if (mode !== "master") return false;
        return yearSlots.some(slot => slot.classId === c.id && slot.day === day
            && `${slot.subject} ${teacher(slot.teacherId)?.name || ""} ${slot.room || ""}`.toLowerCase().includes(searchText));
    });
    const classOptions = activeClasses.filter(c => c.id === classId || matchingClasses.some(match => match.id === c.id));
    const matchingTeachers = activeTeachers.filter(t => !searchText
        || `${t.name} ${t.id} ${t.subject || ""}`.toLowerCase().includes(searchText));
    const teacherOptions = activeTeachers.filter(t => t.id === teacherId || matchingTeachers.some(match => match.id === t.id));
    const shown = mode === "teacher" ? yearSlots.filter(s => s.teacherId === teacherId) : yearSlots.filter(s => s.classId === classId);
    const conflicts = form ? findConflicts(form, slots, classes, teachers, teacherClasses) : [];
    const warnings = slotWarnings(form, slots, teacher);

    const openSlot = (slot?: Slot, preset?: Partial<Slot>) => {
        setIsNew(!slot);
        const next: Slot = slot ? { ...slot } : {
            id: "",
            academicYear,
            term: currentTermId,
            classId: "",
            day: "",
            period: -1,
            subject: "",
            teacherId: "",
            room: "",
            startTime: "",
            endTime: "",
            type: "lesson",
            ...preset,
        };
        // A grid-cell + Add supplies its day/period as a preset, so populate the
        // same read-only times that the Period dropdown change handler provides.
        if (next.period >= 0 && (!next.startTime || !next.endTime)) {
            const [startTime = "", endTime = ""] = String(PERIODS[next.period]?.time || "").match(/\d{1,2}:\d{2}/g) || [];
            next.startTime = startTime;
            next.endTime = endTime;
        }
        setForm(next);
        setFormBase(JSON.stringify(next));
    };
    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (!form || !form.classId || !form.day || form.period < 0 || !form.subject || !form.teacherId || conflicts.length) return;
        const slot = {
            ...form,
            room: form.room || SUBJECT_ROOMS[form.subject] || classes.find(c => c.id === form.classId)?.room || "",
            id: form.id || `${form.classId}-${form.day}-${form.period}-${Date.now().toString(36)}`,
        };
        if (!await settle(isNew ? api.add(slot) : api.update(slot), isNew ? "Period added — no conflicts found" : "Period updated")) return;
        setForm(null);
    };
    const remove = async () => {
        if (!form) return;
        if (await settle(api.remove(form.id), "Period removed")) setForm(null);
    };
    const generate = async () => {
        const next = buildTimetable(classes, teachers, subjectRows);
        if (await settle(api.replaceAll(next), `Generated ${next.length} periods with no conflicts`)) setRegenerate(false);
    };

    const workload = buildWorkload(activeTeachers, yearSlots, className);
    const exportView = (format: ExportFormat) =>
        void exportTimetableView(format, { academicYear, mode, slots: yearSlots, shown, activeClasses, classId, teacherId, day, workload, className, teacher });
    const exportAllClasses = () => exportAllClassTimetables(yearSlots, activeClasses, teacher);

    const classSubjects = subjects.map(subject => ({ subject, count: yearSlots.filter(s => s.classId === classId && s.subject === subject).length }));
    const scheduled = shown.length;
    const capacity = DAYS.length * teachable.length;

    return <div className="operations-page timetable-page">
        <PageHead title={mode === "class" ? "Class Timetable" : "Teacher Timetable"} description="Plan weekly lessons with automatic class, room and teacher conflict validation." onExport={exportView}>
            {mode !== "teacher" && canCreate && <button className="btn btn-secondary" onClick={() => setImportOpen(true)}><Icon name="upload" size={16}/> Import</button>}
            {mode !== "teacher" && canCreate && canDelete && <button className="btn btn-light" onClick={() => setRegenerate(true)}><Icon name="refresh" size={16}/> Auto Generate</button>}
            {mode !== "teacher" && canCreate && <button className="btn btn-primary" onClick={() => openSlot()}><Icon name="plus" size={16}/> Add Period</button>}
            {mode === "class" && <button className="btn btn-secondary" onClick={() => exportView("print")}><Icon name="printer" size={16}/> Print Class Schedule</button>}
            {mode === "teacher" && !!teacherId && <button className="btn btn-secondary" onClick={() => exportView("print")}><Icon name="printer" size={16}/> Print Teacher Schedule</button>}
        </PageHead>
        <SettingsTabs tabs={isTeacherUser ? TABS.filter(tab => tab.id === "teacher") : TABS} active={isTeacherUser ? "teacher" : mode} onChange={next => { setMode(next); setSearch(""); }}/>

        {mode === "workload" ? <>
            <DataTable rows={workload} columns={workloadColumns} title="Teacher Workload" selectable={false} initialSort={{ key: "periods", dir: "desc" }}/>
        </> : <>
            <section className="panel timetable-board">
                <div className="timetable-filter">
                    <div className="tt-selectors">
                        <label className="tt-search"><span className="sr-only">Search</span><Icon name="search" size={15}/><input
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                            placeholder={mode === "teacher" ? "Search teachers" : mode === "master" ? "Search class, subject or teacher" : "Search classes"}
                        /></label>
                        {mode === "class" && <label>Class<select value={classId} onChange={e => setClassId(e.target.value)}>
                            <option value="">Select class</option>
                            {classOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select></label>}
                        {mode === "teacher" && !isTeacherUser && <label>Teacher<select value={teacherId} onChange={e => setTeacherId(e.target.value)}>
                            <option value="">Select teacher</option>
                            {teacherOptions.map(t => <option key={t.id} value={t.id}>{t.name} · {t.subject}</option>)}
                        </select></label>}
                        {mode === "master" && <label>Day<select value={day} onChange={e => setDay(e.target.value)}>
                            <option value="">Select day</option>
                            {DAYS.map(d => <option key={d}>{d}</option>)}
                        </select></label>}
                        <span>
                            Academic Year {academicYear} · {currentTerm?.name || "No current term configured"}
                            {mode !== "master" && <> · <b>{scheduled}</b> of {capacity} periods scheduled</>}
                        </span>
                    </div>
                    {mode === "master" && <div className="table-tools"><button onClick={exportAllClasses}>All classes (.xlsx)</button></div>}
                </div>
                <TimetableGrid
                    mode={mode}
                    slots={yearSlots}
                    shown={shown}
                    activeClasses={mode === "master" ? matchingClasses : activeClasses}
                    classId={classId}
                    teacherId={teacherId}
                    day={day}
                    className={className}
                    teacher={teacher}
                    openSlot={openSlot}
                />
            </section>
            {mode === "class" && !!classId && <section className="panel subject-coverage">
                <div className="panel-heading"><div><h2>Weekly Subject Coverage</h2><p>Periods per subject for {className(classId)}</p></div></div>
                <div className="chip-list">
                    {classSubjects.map(c => <span key={c.subject} className={`chip ${c.count ? "" : "missing"}`}>{c.subject}<b>{c.count}</b></span>)}
                </div>
            </section>}
            <div className="validation-key">
                <span><Icon name="check" size={12}/> Teacher conflicts</span>
                <span><Icon name="check" size={12}/> Classroom conflicts</span>
                <span><Icon name="check" size={12}/> Class conflicts</span>
                <span><Icon name="check" size={12}/> Weekly load limits</span>
            </div>
        </>}

        <SlotEditorModal
            form={form}
            setForm={setForm}
            isNew={isNew}
            formBase={formBase}
            conflicts={conflicts}
            warnings={warnings}
            onSave={save}
            onRemove={remove}
            canSave={isNew ? canCreate : canEdit}
            canDelete={canDelete}
            classes={classes}
            teachers={teachers}
            teacherClasses={teacherClasses}
            activeClasses={activeClasses}
            activeTeachers={activeTeachers}
            subjects={subjects}
            rooms={rooms}
        />

        <Modal
            variant="confirm"
            open={regenerate}
            onClose={() => setRegenerate(false)}
            title="Auto-generate timetable"
            subtitle="This replaces all current periods with a new conflict-free weekly timetable for every active class, based on subject quotas and teacher availability."
            footer={<>
                <button className="btn btn-cancel" onClick={() => setRegenerate(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={generate}>Generate</button>
            </>}
        ><></></Modal>

        <TimetableImportModal
            open={importOpen}
            onClose={() => setImportOpen(false)}
            slots={slots}
            classes={classes}
            teachers={teachers}
            activeClasses={activeClasses}
            activeTeachers={activeTeachers}
            subjects={subjects}
            api={api}
        />
    </div>;
}
