import { useEffect, useMemo, useState } from "react";
import { settle } from "../../lib/remote";
import Icon from "../../components/Icon";
import DatePicker from "../../components/DatePicker";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import { collectionApi, formatDate, StaffAttendance as StaffAttendanceRecord, useDb } from "../../lib/schoolData";
import { latestDay, STAFF_STATUSES } from "./helpers";

/** Staff attendance: check-in, check-out and daily status for teachers and staff. */
export default function StaffAttendance() {
    const { db } = useDb();
    const { teachers, staff, staffAttendance } = db;
    const [date, setDate] = useState(latestDay());
    const [kind, setKind] = useState("");
    const people = useMemo(() => [
        ...teachers.filter(t => t.status === "Active").map(t => ({ id: t.id, name: t.name, role: `Teacher · ${t.subject}`, kind: "Teacher" })),
        ...staff.filter(s => s.status === "Active").map(s => ({ id: s.id, name: String(s.name), role: String(s.designation), kind: "Staff" })),
    ].filter(p => !kind || p.kind === kind), [teachers, staff, kind]);
    const [rows, setRows] = useState<Record<string, StaffAttendanceRecord>>({});
    useEffect(() => {
        setRows(Object.fromEntries(people.map(p => [
            p.id,
            staffAttendance.find(a => a.date === date && a.employeeId === p.id)
                || { id: `${date}|${p.id}`, date, employeeId: p.id, checkIn: "", checkOut: "", status: "Present" as const },
        ])));
    }, [date, people.length, staffAttendance]); // eslint-disable-line react-hooks/exhaustive-deps
    const update = (id: string, patch: Partial<StaffAttendanceRecord>) => setRows({ ...rows, [id]: { ...rows[id], ...patch } });
    const [saving, setSaving] = useState(false);
    const save = async () => {
        setSaving(true);
        await settle(collectionApi("staffAttendance").upsertMany(people.map(p => rows[p.id])), `Staff attendance saved for ${formatDate(date)}`);
        setSaving(false);
    };
    const off = (id: string) => ["Absent", "On Leave"].includes(rows[id]?.status);

    return <div className="operations-page">
        <PageHead title="Staff Attendance" description="Check-in, check-out and daily status for teachers and staff."/>
        <ModuleTabs group="attendance"/>
        <section className="panel filter-card">
            <div className="field"><span>Date</span><DatePicker value={date} onChange={setDate} ariaLabel="Date"/></div>
            <label>
                Type
                <select value={kind} onChange={e => setKind(e.target.value)}>
                    <option value="">Teachers and Staff</option>
                    <option value="Teacher">Teachers</option>
                    <option value="Staff">Staff</option>
                </select>
            </label>
        </section>
        <section className="panel template-datatable">
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Employee ID</th>
                            <th>Name</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Check-in</th>
                            <th>Check-out</th>
                        </tr>
                    </thead>
                    <tbody>
                        {people.map(p => <tr key={p.id}>
                            <td><span className="record-id">{p.id}</span></td>
                            <td><b className="text-title">{p.name}</b></td>
                            <td>{p.role}</td>
                            <td>
                                <select
                                    className="table-input"
                                    value={rows[p.id]?.status || "Present"}
                                    onChange={e => update(p.id, { status: e.target.value as StaffAttendanceRecord["status"] })}>
                                    {STAFF_STATUSES.map(s => <option key={s}>{s}</option>)}
                                </select>
                            </td>
                            <td>
                                <input className="table-input" type="time" value={rows[p.id]?.checkIn || ""} disabled={off(p.id)}
                                    onChange={e => update(p.id, { checkIn: e.target.value })}/>
                            </td>
                            <td>
                                <input className="table-input" type="time" value={rows[p.id]?.checkOut || ""} disabled={off(p.id)}
                                    onChange={e => update(p.id, { checkOut: e.target.value })}/>
                            </td>
                        </tr>)}
                    </tbody>
                </table>
            </div>
            <div className="attendance-submit">
                <span className="muted">
                    {staffAttendance.some(a => a.date === date) ? "Already recorded — saving updates it." : "Not yet recorded for this date."}
                </span>
                <button className="btn btn-primary" onClick={save} disabled={saving}><Icon name="check" size={15}/> Save Attendance</button>
            </div>
        </section>
    </div>;
}
