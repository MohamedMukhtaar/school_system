import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import DataTable, { Column } from "../../components/DataTable";
import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import ModuleTabs from "../../components/ModuleTabs";
import PageHead from "../../components/PageHead";
import SearchSelect from "../../components/SearchSelect";
import StatusBadge from "../../components/StatusBadge";
import { useT } from "../../lib/i18n";
import { PATHS } from "../../lib/entities";
import { apiError } from "../../lib/remote";
import { collectionApi, formatDate, studentMetrics, todayIso, useDb } from "../../lib/schoolData";
import type { Student } from "../../lib/schoolData";
import { usePermission } from "../../hooks/usePermission";
import Unauthorized from "../Unauthorized";
import "./StudentModulePage.css";

type Mode = "status" | "overview";
type Status = Student["status"];

const STATUSES: Status[] = ["Active", "Inactive", "Graduated", "Transferred", "Dropped"];
const NON_ACTIVE_STATUSES: Status[] = ["Inactive", "Graduated", "Transferred", "Dropped"];
const STATUS_CARD_META: Record<Exclude<Status, "Active">, { icon: "lock" | "award" | "refresh" | "alert"; tone: string; subtitle: string }> = {
    Inactive: { icon: "lock", tone: "danger", subtitle: "Inactive students" },
    Graduated: { icon: "award", tone: "info", subtitle: "Graduated students" },
    Transferred: { icon: "refresh", tone: "violet", subtitle: "Transferred students" },
    Dropped: { icon: "alert", tone: "warning", subtitle: "Dropped students" },
};
const money = (value: number) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const percent = (value: number) => `${Math.round(value)}%`;

type StudentRow = Student & {
    className: string;
    attendance: number | null;
    outstanding: number;
};

function Kpi({ icon, label, value, detail, tone = "" }: { icon: "users" | "check" | "alert" | "money"; label: string; value: string | number; detail: string; tone?: string }) {
    return <article className={`report-kpi ${tone}`}>
        <div className="kpi-top"><div><small>{label}</small><strong>{value}</strong></div><span className="kpi-icon"><Icon name={icon} size={19}/></span></div>
        <p>{detail}</p>
    </article>;
}

function StudentStatus({ db }: { db: ReturnType<typeof useDb>["db"] }) {
    const { tr } = useT();
    const { hasPermission } = usePermission();
    const canEdit = hasPermission("edit students");
    const [filter, setFilter] = useState<Status | "">("");
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedStudentId, setSelectedStudentId] = useState("");
    const [nextStatus, setNextStatus] = useState<Status>("Inactive");
    const [reason, setReason] = useState("");
    const [saving, setSaving] = useState(false);

    const rows = useMemo<StudentRow[]>(() => db.students
        .filter(student => student.status !== "Active" && (!filter || student.status === filter))
        .map(student => {
            const metric = studentMetrics(student);
            return {
                ...student,
                className: db.classes.find(item => item.id === student.classId)?.name || "Not assigned",
                attendance: metric.schoolDays ? metric.rate : null,
                outstanding: metric.balance,
            };
        }), [db.students, db.classes, db.attendance, db.studentCharges, db.feePayments, filter]);

    const counts = useMemo(
        () => Object.fromEntries(NON_ACTIVE_STATUSES.map(status => [status, db.students.filter(student => student.status === status).length])) as Record<Exclude<Status, "Active">, number>,
        [db.students],
    );
    const studentChoices = useMemo(() => db.students.map(student => {
        const cls = db.classes.find(item => item.id === student.classId)?.name || "Not assigned";
        return {
            value: student.id,
            label: `${student.name} (${student.status})`,
            hint: `${student.id} · ${cls}`,
        };
    }), [db.students, db.classes]);

    const selectedStudent = db.students.find(student => student.id === selectedStudentId) || null;

    const openModalFor = (student?: Student) => {
        if (student) {
            setSelectedStudentId(student.id);
            setNextStatus(student.status === "Active" ? "Inactive" : "Active");
            setReason(student.statusReason || "");
        } else {
            setSelectedStudentId("");
            setNextStatus("Inactive");
            setReason("");
        }
        setModalOpen(true);
    };

    const pickStudent = (studentId: string) => {
        setSelectedStudentId(studentId);
        const target = db.students.find(item => item.id === studentId);
        if (target) {
            setNextStatus(target.status === "Active" ? "Inactive" : "Active");
            setReason(target.statusReason || "");
        }
    };

    const close = () => { if (!saving) setModalOpen(false); };
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!selectedStudent || saving) return;
        if (nextStatus !== "Active" && reason.trim().length < 3) {
            toast.error(tr("Add a short reason for this student status change."));
            return;
        }
        setSaving(true);
        try {
            await collectionApi("students").update({
                ...selectedStudent,
                status: nextStatus,
                statusReason: nextStatus === "Active" ? "" : reason.trim(),
                statusDate: todayIso(),
                statusOnly: true,
            });
            toast.success(`${selectedStudent.name} — ${tr(nextStatus)}`);
            setModalOpen(false);
        } catch (error) {
            toast.error(apiError(error));
        } finally {
            setSaving(false);
        }
    };

    const columns: Column<StudentRow>[] = [
        { key: "name", header: "Student", value: row => row.name, render: row => <div className="student-status-name"><b>{row.name}</b><small>{row.id}</small></div> },
        { key: "className", header: "Class", value: row => row.className },
        { key: "status", header: "Status", render: row => <StatusBadge value={row.status}/> },
        { key: "attendance", header: "Attendance", align: "right", value: row => row.attendance ?? -1, render: row => row.attendance === null ? <span className="muted">{tr("Not recorded")}</span> : <span className={row.attendance < 75 ? "student-low-rate" : ""}>{percent(row.attendance)}</span> },
        { key: "outstanding", header: "Outstanding", align: "right", value: row => row.outstanding, render: row => row.outstanding ? <b className="student-balance">{money(row.outstanding)}</b> : <span className="student-clear">{tr("Clear")}</span> },
        { key: "statusDate", header: "Changed", value: row => row.statusDate || "", render: row => row.statusDate ? <span>{formatDate(row.statusDate)}</span> : <span className="muted">—</span> },
        { key: "statusReason", header: "Reason", value: row => row.statusReason || "", render: row => row.statusReason || <span className="muted">—</span> },
    ];

    return <div className="student-module">
        <PageHead title="Student Status" description="Review non-active students and manage status transitions with a documented reason.">
            {canEdit && <button type="button" className="btn btn-primary" onClick={() => openModalFor()}><Icon name="edit" size={16}/> {tr("Change Student Status")}</button>}
        </PageHead>
        <ModuleTabs group="students"/>
        <section className="student-status-summary" aria-label="Student status summary">
            {NON_ACTIVE_STATUSES.map(status => {
                const key = status as Exclude<Status, "Active">;
                const meta = STATUS_CARD_META[key];
                const selected = filter === status;
                return <button key={status} type="button" className={`student-status-count tone-${meta.tone} ${selected ? "is-selected" : ""}`} onClick={() => setFilter(current => current === status ? "" : status)}>
                    <div className="status-card-top">
                        <div>
                            <span className="status-card-title">{tr(status)}</span>
                            <b className="status-card-value">{counts[key]}</b>
                        </div>
                        <span className={`status-card-icon tone-${meta.tone}`}><Icon name={meta.icon} size={18}/></span>
                    </div>
                    <div className="status-card-foot">
                        <span className="status-card-sub">{tr(meta.subtitle)}</span>
                        {selected && <span className="status-card-active-pill">{tr("Filtered")}</span>}
                    </div>
                </button>;
            })}
        </section>
        <DataTable
            rows={rows}
            columns={columns}
            title="Student Status"
            searchPlaceholder="Search student, class or status"
            selectable={false}
            filters={<select value={filter} onChange={event => setFilter(event.target.value as Status | "")} aria-label="Filter student status">
                <option value="">{tr("All non-active")}</option>
                {NON_ACTIVE_STATUSES.map(status => <option key={status} value={status}>{tr(status)}</option>)}
            </select>}
            actions={canEdit ? row => <button title={tr("Change Student Status")} onClick={() => openModalFor(row)}><Icon name="edit" size={14}/></button> : undefined}
            emptyText="No non-active students found."
        />
        <Modal
            open={modalOpen}
            title={tr("Change Student Status")}
            subtitle={selectedStudent ? `${selectedStudent.name} · ${selectedStudent.id}` : tr("Select a student to activate, deactivate, graduate, transfer or mark as dropped.")}
            onClose={close}
            footer={<><button className="btn btn-secondary" type="button" onClick={close} disabled={saving}>{tr("Cancel")}</button><button className="btn btn-primary" type="submit" form="student-status-form" disabled={saving || !selectedStudent}>{saving ? tr("Saving…") : tr("Save Status")}</button></>}
        >
            <form id="student-status-form" className="student-status-form" onSubmit={submit}>
                <div className="field">
                    <span>{tr("Student")} <i>*</i></span>
                    <SearchSelect value={selectedStudentId} onChange={pickStudent} choices={studentChoices} placeholder="Select student"/>
                </div>
                {selectedStudent && <div className="student-status-current"><span>{tr("Current status")}</span><StatusBadge value={selectedStudent.status}/></div>}
                <label className="field"><span>{tr("New Status")} <i>*</i></span><select value={nextStatus} onChange={event => setNextStatus(event.target.value as Status)}>{STATUSES.map(status => <option key={status} value={status}>{tr(status)}</option>)}</select></label>
                <label className="field"><span>{tr("Reason")} {nextStatus !== "Active" && <i>*</i>}</span><textarea value={reason} onChange={event => setReason(event.target.value)} placeholder={nextStatus === "Active" ? tr("Optional note when reactivating this student") : tr(`Why is this student ${nextStatus.toLowerCase()}?`)} rows={3}/></label>
                <p className="form-hint">{tr("The change is dated today and the active enrollment is updated to the same status.")}</p>
            </form>
        </Modal>
    </div>;
}

function StudentOverview({ db }: { db: ReturnType<typeof useDb>["db"] }) {
    const data = useMemo(() => {
        const active = db.students.filter(student => student.status === "Active");
        const studentRows = active.map(student => ({ student, metric: studentMetrics(student) }));
        const withAttendance = studentRows.filter(item => item.metric.schoolDays > 0);
        const attendanceRate = withAttendance.length ? withAttendance.reduce((sum, item) => sum + item.metric.rate, 0) / withAttendance.length : null;
        const outstanding = studentRows.reduce((sum, item) => sum + item.metric.balance, 0);
        const attention = active.map(student => ({ student, metric: studentMetrics(student) }))
            .filter(({ metric }) => metric.balance > 0 || (metric.schoolDays > 0 && metric.rate < 75))
            .sort((a, b) => b.metric.balance - a.metric.balance || a.metric.rate - b.metric.rate);
        const classRows = db.classes.map(item => {
            const count = active.filter(student => student.classId === item.id).length;
            const capacity = Number(item.capacity || 0);
            return { id: item.id, name: item.name, level: item.level, count, capacity, utilisation: capacity ? count / capacity * 100 : null };
        }).filter(row => row.count || row.capacity).sort((a, b) => a.name.localeCompare(b.name));
        return { active, attendanceRate, outstanding, attention, classRows, withAttendance: withAttendance.length };
    }, [db.students, db.classes, db.attendance, db.studentCharges, db.feePayments]);

    const classColumns: Column<typeof data.classRows[number]>[] = [
        { key: "name", header: "Class", render: row => <b className="text-title">{row.name}</b> },
        { key: "level", header: "Level" },
        { key: "count", header: "Active Students", align: "right" },
        { key: "capacity", header: "Capacity", align: "right", render: row => row.capacity || <span className="muted">Not set</span> },
        { key: "utilisation", header: "Filled", align: "right", value: row => row.utilisation ?? -1, render: row => row.utilisation === null ? <span className="muted">—</span> : <span className={row.utilisation > 100 ? "student-over-capacity" : ""}>{percent(row.utilisation)}</span> },
    ];
    type AttentionRow = typeof data.attention[number] & { id: string; className: string };
    const attentionRows = data.attention.map(item => ({ ...item, id: item.student.id, className: db.classes.find(cls => cls.id === item.student.classId)?.name || "Not assigned" }));
    const attentionColumns: Column<AttentionRow>[] = [
        { key: "student", header: "Student", value: row => row.student.name, render: row => <div className="student-status-name"><b>{row.student.name}</b><small>{row.student.id}</small></div> },
        { key: "className", header: "Class" },
        { key: "status", header: "Status", value: row => row.student.status, render: row => <StatusBadge value={row.student.status}/> },
        { key: "attendance", header: "Attendance", align: "right", value: row => row.metric.rate, render: row => row.metric.schoolDays ? <span className={row.metric.rate < 75 ? "student-low-rate" : ""}>{percent(row.metric.rate)}</span> : <span className="muted">Not recorded</span> },
        { key: "balance", header: "Outstanding", align: "right", value: row => row.metric.balance, render: row => row.metric.balance ? <b className="student-balance">{money(row.metric.balance)}</b> : <span className="student-clear">Clear</span> },
    ];
    const categories = [
        ["New admissions", data.active.filter(student => student.admissionType !== "Transfer").length],
        ["Transfer students", data.active.filter(student => student.admissionType === "Transfer").length],
        ["Refugee students", data.active.filter(student => student.studentCategory === "Refugee").length],
        ["Students with disability", data.active.filter(student => student.hasDisability === "Yes").length],
    ];

    return <div className="student-module student-overview">
        <PageHead title="Student Overview" description="Live summary of enrollment, attendance, inclusion, class capacity and fee balances.">
            <Link className="btn btn-primary" to={PATHS.students}><Icon name="users" size={16}/> Manage Students</Link>
        </PageHead>
        <ModuleTabs group="students"/>
        <section className="report-kpis student-overview-kpis">
            <Kpi icon="users" label="Total Students" value={data.active.length} detail={`${data.active.length} currently active`} />
            <Kpi icon="check" label="Attendance Rate" value={data.attendanceRate === null ? "—" : percent(data.attendanceRate)} detail={data.withAttendance ? `Based on ${data.withAttendance} active student records` : "No attendance recorded yet"} tone="green" />
            <Kpi icon="alert" label="Needs Attention" value={data.attention.length} detail="Active students with low attendance or an unpaid balance" tone="violet" />
            <Kpi icon="money" label="Outstanding Fees" value={money(data.outstanding)} detail="Across active student charges" tone="blue" />
        </section>
        <section className="student-overview-grid">
            <article className="panel student-overview-panel">
                <div className="panel-heading"><div><h2>Student Profile Snapshot</h2><p>Admission and inclusion information from active student records.</p></div></div>
                <div className="student-profile-stats">
                    {categories.map(([label, value]) => <div key={String(label)}><b>{value}</b><span>{label}</span></div>)}
                    <div><b>{data.active.filter(student => student.gender === "Male").length}</b><span>Male students</span></div>
                    <div><b>{data.active.filter(student => student.gender === "Female").length}</b><span>Female students</span></div>
                </div>
            </article>
            <article className="panel student-overview-panel student-status-breakdown">
                <div className="panel-heading"><div><h2>Status Breakdown</h2><p>Current position of every student in the school.</p></div><Link to={PATHS.studentStatus}>Manage status</Link></div>
                <div className="student-breakdown-list">
                    {STATUSES.map(status => {
                        const count = db.students.filter(student => student.status === status).length;
                        const share = db.students.length ? count / db.students.length * 100 : 0;
                        return <div key={status}><div><StatusBadge value={status}/><b>{count}</b></div><span><i style={{ width: `${share}%` }}/></span></div>;
                    })}
                </div>
            </article>
        </section>
        <section className="student-overview-tables">
            <div><div className="student-section-heading"><div><h2>Class Enrollment</h2><p>Current active students against each class capacity.</p></div></div><DataTable rows={data.classRows} columns={classColumns} title="Class Enrollment" selectable={false} pageSize={10} searchPlaceholder="Search class or level" emptyText="No class enrollment is available yet."/></div>
            <div><div className="student-section-heading"><div><h2>Students Needing Attention</h2><p>Follow up on inactive records, low attendance, and unpaid balances.</p></div><Link className="btn btn-secondary compact" to={PATHS.studentStatus}>Review Status</Link></div><DataTable rows={attentionRows} columns={attentionColumns} title="Students Needing Attention" selectable={false} pageSize={8} searchPlaceholder="Search student or class" emptyText="No students need attention right now."/></div>
        </section>
    </div>;
}

/** Student module pages beyond the standard profile table. */
export default function StudentModulePage({ mode }: { mode: Mode }) {
    const { hasPermission } = usePermission();
    const { db } = useDb();
    if (!hasPermission("view students")) return <Unauthorized/>;
    return mode === "status" ? <StudentStatus db={db}/> : <StudentOverview db={db}/>;
}
