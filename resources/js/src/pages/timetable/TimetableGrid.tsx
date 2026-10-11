import { DAYS, PERIODS, SchoolClass, Slot, Teacher } from "../../lib/schoolData";
import { Mode, teachable } from "./helpers";

type OpenSlot = (slot?: Slot, preset?: Partial<Slot>) => void;

type Props = {
    mode: Mode;
    slots: Slot[];
    shown: Slot[];
    activeClasses: SchoolClass[];
    classId: string;
    teacherId: string;
    day: string;
    className: (id: string) => string;
    teacher: (id: string) => Teacher | undefined;
    openSlot: OpenSlot;
};

/** Daily master view: every active class against the teaching periods of one day. */
function MasterTable({ slots, activeClasses, day, teacher, openSlot }: Props) {
    return <table className="master-table">
        <thead>
            <tr>
                <th>Class</th>
                {teachable.map(p => <th key={p.index}>{p.label}<small>{p.time}</small></th>)}
            </tr>
        </thead>
        <tbody>{activeClasses.map(c => <tr key={c.id}>
            <th>{c.name}<small>{c.room}</small></th>
            {teachable.map(p => {
                const s = slots.find(x => x.classId === c.id && x.day === day && x.period === p.index);
                return <td key={p.index}>
                    {s
                        ? <button className="period-card" onClick={() => openSlot(s)}>
                            <b>{s.subject}</b>
                            <span>{teacher(s.teacherId)?.name || "Unassigned"}</span>
                        </button>
                        : <button className="empty-period" onClick={() => openSlot(undefined, { classId: c.id, day, period: p.index })}>+ Add</button>}
                </td>;
            })}
        </tr>)}</tbody>
    </table>;
}

/** Weekly grid (periods × days) for one class or one teacher. */
function WeekTable({ mode, shown, classId, teacherId, className, teacher, openSlot }: Props) {
    return <table>
        <thead>
            <tr>
                <th>Period</th>
                {DAYS.map(d => <th key={d}>{d}</th>)}
            </tr>
        </thead>
        <tbody>{PERIODS.map((p, i) => p.isBreak
            ? <tr key={p.label} className="break-row">
                <th>{p.label}<small>{p.time}</small></th>
                <td colSpan={DAYS.length}>
                    <div className="period-card break"><b>Break Time</b><span>All classes · {p.time}</span></div>
                </td>
            </tr>
            : <tr key={p.label}>
                <th>{p.label}<small>{p.time}</small></th>
                {DAYS.map(d => {
                    const s = shown.find(x => x.day === d && x.period === i);
                    return <td key={d}>
                        {s && mode === "teacher"
                            ? <div className={`period-card ${s.type === "lesson" ? "" : "non-teaching"}`}>
                                <b>{s.subject}</b>
                                <span>{className(s.classId)}</span>
                                <small>{s.room}</small>
                            </div>
                            : s
                            ? <button className={`period-card ${s.type === "lesson" ? "" : "non-teaching"}`} onClick={() => openSlot(s)}>
                                <b>{s.subject}</b>
                                <span>{mode === "class" ? teacher(s.teacherId)?.name || "Unassigned" : className(s.classId)}</span>
                                <small>{s.room}</small>
                            </button>
                            : mode === "teacher"
                            ? <div className="empty-period timetable-free">Free</div>
                            : <button
                                className="empty-period"
                                onClick={() => openSlot(undefined, mode === "class" ? { classId, day: d, period: i } : { teacherId, day: d, period: i })}
                            >+ Add</button>}
                    </td>;
                })}
            </tr>)}</tbody>
    </table>;
}

/** The scrolling timetable area: master table on the daily view, otherwise the weekly grid. */
export default function TimetableGrid(props: Props) {
    const selected = props.mode === "class" ? !!props.classId : props.mode === "teacher" ? !!props.teacherId : !!props.day;
    return <div className="timetable-scroll">
        {selected && (props.mode === "master" ? <MasterTable {...props}/> : <WeekTable {...props}/>) }
    </div>;
}
