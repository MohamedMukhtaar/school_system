import ImportModal, { ImportField } from "../../components/ImportModal";
import { CollectionApi, DAYS, SchoolClass, Slot, SUBJECT_ROOMS, Teacher } from "../../lib/schoolData";
import { findConflicts, periodIndex } from "./helpers";

type Props = {
    open: boolean;
    onClose: () => void;
    slots: Slot[];
    classes: SchoolClass[];
    teachers: Teacher[];
    activeClasses: SchoolClass[];
    activeTeachers: Teacher[];
    subjects: string[];
    api: CollectionApi<Slot>;
};

/** Imports periods from .xlsx / .csv; each row replaces whatever the class had in that cell. */
export default function TimetableImportModal({ open, onClose, slots, classes, teachers, activeClasses, activeTeachers, subjects, api }: Props) {
    const importFields: ImportField[] = [
        { key: "classId", label: "Class", required: true, hint: "Class code or name" },
        { key: "day", label: "Day", required: true, options: DAYS },
        { key: "period", label: "Period", required: true, hint: "Period 1 – Period 6, or 1 – 6" },
        { key: "subject", label: "Subject", required: true, options: subjects },
        { key: "teacherId", label: "Teacher", hint: "Teacher ID or full name" },
        { key: "room", label: "Room" },
    ];

    const build = (v: Record<string, string>) => {
        const cls = classes.find(c => c.id.toLowerCase() === v.classId.toLowerCase() || c.name.toLowerCase() === v.classId.toLowerCase());
        const period = periodIndex(v.period);
        const t = v.teacherId
            ? teachers.find(x => x.id.toLowerCase() === v.teacherId.toLowerCase() || x.name.toLowerCase() === v.teacherId.toLowerCase())
            : undefined;
        const errors = [
            !cls && `Class "${v.classId}" does not exist`,
            period < 0 && `Period "${v.period}" is not valid`,
            v.teacherId && !t && `Teacher "${v.teacherId}" does not exist`,
        ].filter(Boolean) as string[];
        if (errors.length || !cls) return { errors };
        const slot: Slot = {
            id: `${cls.id}|${v.day}|${period}`,
            classId: cls.id,
            day: v.day,
            period,
            subject: v.subject,
            teacherId: t?.id || "",
            room: v.room || SUBJECT_ROOMS[v.subject] || cls.room,
            type: "lesson",
        };
        // the imported period replaces whatever the class had in that cell
        const others = slots.filter(s => !(s.classId === cls.id && s.day === v.day && s.period === period));
        const problems = findConflicts(slot, others, classes, teachers);
        return problems.length ? { errors: problems } : { row: slot, errors: [] };
    };

    const onImport = (rows: Slot[]) => {
        const cells = new Set(rows.map(r => r.id));
        const kept = slots.filter(s => !cells.has(`${s.classId}|${s.day}|${s.period}`));
        const replaced = slots.length - kept.length;
        return Promise.resolve(api.replaceAll([...kept, ...rows])).then(() => ({ created: rows.length - replaced, updated: replaced }));
    };

    return <ImportModal<Slot>
        open={open}
        onClose={onClose}
        title="Timetable"
        fields={importFields}
        existingIds={new Set(slots.map(s => `${s.classId}|${s.day}|${s.period}`))}
        build={build}
        onImport={onImport}
        sampleRows={[]}
    />;
}
