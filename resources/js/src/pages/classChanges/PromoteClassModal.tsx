import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import DatePicker from "../../components/DatePicker";
import Modal from "../../components/Modal";
import SearchSelect from "../../components/SearchSelect";
import axiosInstance from "../../utils/axios";
import { apiError } from "../../lib/remote";
import { ACADEMIC_YEAR, todayIso, useCollection } from "../../lib/schoolData";
import { classLabel, classRoster, dbIdOf, reloadAfterMove } from "./shared";

type Props = { open: boolean; onClose: () => void };

/**
 * End of year: a whole class moves to a class of the next grade in the next academic year
 * (e.g. Grade 6 - A 2026/27 → Grade 7 - A 2027/28). The new class is created when it does not exist yet.
 */
export default function PromoteClassModal({ open, onClose }: Props) {
    const [classes] = useCollection("classes");
    const [levels] = useCollection("levels");
    const [years] = useCollection("academicYears");
    const [students] = useCollection("students");
    const [enrollments] = useCollection("enrollments");
    const [fromId, setFromId] = useState("");
    const [toYear, setToYear] = useState("");
    const [toLevel, setToLevel] = useState("");
    const [toClass, setToClass] = useState("");
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [date, setDate] = useState(todayIso());
    const [busy, setBusy] = useState(false);

    const from = classes.find(c => c.id === fromId);
    const fromYear = ACADEMIC_YEAR;
    const fromYearRow = years.find(y => y.id === fromYear);
    // later years first in time order; the next one is the default
    const laterYears = years.filter(y => String(y.startDate) > String(fromYearRow?.startDate || "")).sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
    const sortedLevels = [...levels].sort((a, b) => Number(a.order) - Number(b.order));
    const nextLevel = (name?: string) => {
        const i = sortedLevels.findIndex(l => l.name === name);
        return i >= 0 ? sortedLevels[i + 1] : undefined;
    };
    const roster = useMemo(() => (from ? classRoster(from.id, enrollments, students, fromYear) : []), [from, enrollments, students, fromYear]);
    const yearClasses = classes.filter(c => c.status === "Active" && c.level === toLevel);
    const level = levels.find(l => l.name === toLevel);

    useEffect(() => { if (open) { setFromId(""); setDate(todayIso()); } }, [open]);
    useEffect(() => {
        setToYear(laterYears[0]?.id || "");
        setToLevel(String(nextLevel(from?.level)?.name || ""));
        setPicked(new Set(roster.map(s => s.id)));
    }, [fromId, roster.length]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        const same = yearClasses.find(c => String(c.section).toUpperCase() === String(from?.section).toUpperCase());
        setToClass(same?.id || "");
    }, [toYear, toLevel, fromId]); // eslint-disable-line react-hooks/exhaustive-deps

    const sources = classes.filter(c => c.status === "Active" && classRoster(c.id, enrollments, students, fromYear).length > 0);
    const toggle = (id: string) => setPicked(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

    const save = async () => {
        const year = years.find(y => y.id === toYear);
        if (!from || !year || !level || !toClass) { toast.error("Choose the class, new academic year, new grade and target class."); return; }
        if (!picked.size) { toast.error("Tick at least one student."); return; }
        setBusy(true);
        try {
            const target = classes.find(c => c.id === toClass);
            const response = await axiosInstance.post("/school/promotions", {
                from_class_id: dbIdOf(from), to_academic_year_id: dbIdOf(year), to_level_id: dbIdOf(level),
                to_class_id: target ? dbIdOf(target) : null, date,
                student_ids: roster.filter(s => picked.has(s.id)).map(s => dbIdOf(s as { apiId?: unknown; id: string })),
            });
            await reloadAfterMove();
            toast.success(response.data?.message || "Class promoted");
            onClose();
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    return <Modal open={open} onClose={onClose} size="wide" title="Promote Class" subtitle="Move a whole class to the next grade for the new academic year."
        footer={<><button className="btn btn-cancel" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || !from || !toYear || !toLevel || !toClass || !picked.size} onClick={() => void save()}>{busy ? "Promoting…" : `Promote ${picked.size} Students`}</button></>}>
        <div className="form-grid clean-form">
            <div className="field"><span>From Class <i>*</i></span>
                <SearchSelect value={fromId} onChange={setFromId} choices={sources.map(c => ({ value: c.id, label: classLabel(c) }))} placeholder="Select class"/>
            </div>
            <div className="field"><span>To Academic Year <i>*</i></span>
                <SearchSelect value={toYear} onChange={setToYear} disabled={!from || !laterYears.length} choices={laterYears.map(y => ({ value: y.id, label: y.id }))} placeholder={laterYears.length ? "Select academic year" : "Add the next academic year first"}/>
            </div>
            <div className="field"><span>To Grade <i>*</i></span>
                <SearchSelect value={toLevel} onChange={setToLevel} disabled={!from} choices={sortedLevels.map(l => ({ value: String(l.name), label: String(l.name) }))} placeholder="Select grade"/>
            </div>
            <div className="field"><span>To Class <i>*</i></span>
                <SearchSelect value={toClass} onChange={setToClass} disabled={!from || !toLevel || !yearClasses.length} choices={yearClasses.map(c => ({ value: c.id, label: c.name }))} placeholder={yearClasses.length ? "Select class" : "Create the target class first"}/>
            </div>
            <div className="field"><span>Promotion Date</span><DatePicker value={date} onChange={setDate} ariaLabel="Promotion Date"/></div>
        </div>
        {from && <div className="promote-roster">
            <div className="promote-roster-head">
                <b>{picked.size} of {roster.length} students move up</b>
                <span>Untick a student who repeats {from.level}.</span>
                <button type="button" className="btn btn-light btn-sm" onClick={() => setPicked(picked.size === roster.length ? new Set() : new Set(roster.map(s => s.id)))}>
                    {picked.size === roster.length ? "Untick all" : "Tick all"}
                </button>
            </div>
            <div className="promote-roster-list">
                {roster.map(s => <label key={s.id} className={picked.has(s.id) ? "is-on" : ""}>
                    <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)}/>
                    <span>{s.name}</span><small>{s.id}</small>
                </label>)}
            </div>
        </div>}
    </Modal>;
}
