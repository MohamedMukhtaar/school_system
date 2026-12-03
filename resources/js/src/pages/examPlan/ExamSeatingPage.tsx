/* Exam Seating (table exam_seating): which room and seat every student goes to for an exam, and the printouts
   (one sheet per class with its papers and students' rooms, room door lists, student exam cards). */
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import SearchSelect from "../../components/SearchSelect";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import axiosInstance from "../../utils/axios";
import { apiError, useRemote } from "../../lib/remote";
import { examSeating } from "../../lib/remoteCollections";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import { useCollection } from "../../lib/schoolData";
import { printHallSummary, printRoomLists, printStudentCards, Seat } from "./printSheets";

const apiOf = (row?: { apiId?: unknown; id: string }) => Number(row?.apiId ?? row?.id);

export default function ExamSeatingPage() {
    const seats = useRemote(examSeating) as unknown as Seat[];
    const [exams] = useCollection("exams");
    const [rooms] = useCollection("rooms");
    const [classes] = useCollection("classes");
    const [shifts] = useCollection("shifts");
    const [students] = useCollection("students");
    const [enrollments] = useCollection("enrollments");
    const [schedules] = useCollection("examSchedules");
    const [teachers] = useCollection("teachers");
    const [staff] = useCollection("staff");
    const [examId, setExamId] = useState(() => exams.find(e => schedules.some(s => s.examId === e.id))?.id || exams[0]?.id || "");
    const [shiftId, setShiftId] = useState(() => shifts.find(shift => shift.status === "Active")?.id || "");
    const selectedShift = shifts.find(shift => shift.id === shiftId);
    const exam = exams.find(e => e.id === examId);
    const available = rooms.filter(r => r.status === "Available").sort((a, b) => Number(b.capacity) - Number(a.capacity));
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [roomFilter, setRoomFilter] = useState("");
    const [busy, setBusy] = useState(false);
    useEffect(() => { if (!shifts.some(shift => shift.id === shiftId)) setShiftId(shifts.find(shift => shift.status === "Active")?.id || ""); }, [shifts.length]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { setPicked(new Set(available.map(r => r.id))); }, [available.length]); // eslint-disable-line react-hooks/exhaustive-deps

    const examSchedules = schedules.filter(s => s.examId === examId);
    const classIds = [...new Set(examSchedules.map(s => String(s.classId)))].filter(id => classes.some(c => c.id === id && c.shift === selectedShift?.name))
        .sort((a, b) => String(classes.find(c => c.id === a)?.name).localeCompare(String(classes.find(c => c.id === b)?.name)));
    const sitting = students.filter(s => s.status === "Active" && classIds.includes(s.classId)).length;
    const capacity = available.filter(r => picked.has(r.id)).reduce((a, r) => a + Number(r.capacity || 0), 0);
    const mine = useMemo(() => seats.filter(s => s.examId === examId), [seats, examId]);
    const rows = mine.filter(s => !roomFilter || s.room === roomFilter);
    const shown = useRef<Seat[]>(rows);
    const byRoom = [...new Set(mine.map(s => s.room))].sort().map(room => ({ room, list: mine.filter(s => s.room === room) }));
    const nameOf = (id: string) => students.find(s => s.id === id)?.name || id;
    const className = (id: string) => classes.find(c => c.id === id)?.name || id;
    const staffName = (id: string) => teachers.find(t => t.id === id)?.name || String(staff.find(s => s.id === id)?.name || "");
    const rollNo = (studentId: string, classId?: string) => String(enrollments.find(e => e.studentId === studentId && (!classId || e.classId === classId) && e.status === "Active")?.rollNo || "—");
    const data = { examName: `${exam?.name || ""} ${exam?.termName || ""}`.trim(), classes, students, schedules: examSchedules, seats: mine, staffName, rollNo };

    const columns: Column<Seat>[] = [
        { key: "room", header: "Room", render: s => <b>{s.room}</b> },
        { key: "seat", header: "Seat", align: "center" },
        { key: "studentId", header: "Roll No", value: s => rollNo(s.studentId, s.classId), render: s => <span className="record-id">{rollNo(s.studentId, s.classId)}</span> },
        { key: "student", header: "Student", value: s => nameOf(s.studentId), render: s => <b>{nameOf(s.studentId)}</b> },
        { key: "classId", header: "Class", value: s => className(s.classId) },
    ];
    const exportView = (format: ExportFormat) => exportSheet(format, `Exam Seating ${data.examName}`, sheetFromColumns(columns, shown.current), `${shown.current.length} seats`);

    const seat = async () => {
        if (!exam) return;
        if (!classIds.length) { toast.error("Generate the exam schedule first (Exam Schedules → Generate Schedule)."); return; }
        setBusy(true);
        try {
            const response = await axiosInstance.post(`/school/exams/${apiOf(exam)}/seating`, {
                room_ids: available.filter(r => picked.has(r.id)).map(apiOf), class_ids: classIds.map(id => apiOf(classes.find(c => c.id === id))),
            });
            await examSeating.load(true);
            toast.success(response.data?.message || "Students seated");
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };
    const flip = (id: string) => setPicked(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
    const needSeats = () => { if (!mine.length) { toast.error("Seat the students first."); return false; } return true; };

    return <div className="operations-page">
        <PageHead title="Exam Seating" description="Choose rooms, seat students automatically, then print room lists, the hall summary or exam cards." onExport={exportView} onRefresh={() => void examSeating.load(true)}>
            <button className="btn btn-secondary" onClick={() => needSeats() && void printRoomLists(data)}><Icon name="printer" size={16}/> Room Lists</button>
            <button className="btn btn-secondary" onClick={() => needSeats() && void printHallSummary(data)}><Icon name="printer" size={16}/> Hall Summary</button>
            <button className="btn btn-secondary" onClick={() => needSeats() && void printStudentCards(classIds, data)}><Icon name="printer" size={16}/> Exam Cards</button>
        </PageHead>
        <ModuleTabs group="exams"/>
        <section className="panel filter-card">
            <div className="field"><span>Exam</span><SearchSelect value={examId} onChange={setExamId} choices={exams.map(e => ({ value: e.id, label: `${e.name} · ${e.termName}` }))} placeholder="Select exam"/></div>
            <div className="field"><span>Shift</span><SearchSelect value={shiftId} onChange={setShiftId} choices={shifts.filter(shift => shift.status === "Active").map(shift => ({ value: shift.id, label: String(shift.name || "") }))} placeholder="Select shift"/></div>
            <div className="filter-meta"><span>Seating <b>Mixed classes</b></span></div>
            <div className="filter-meta"><span>Classes <b>{classIds.length}</b></span><span>Students <b>{sitting}</b></span><span>Seats chosen <b className={capacity < sitting ? "gen-warning" : ""}>{capacity}</b></span></div>
            <button className="btn btn-primary" disabled={busy || !shiftId || !classIds.length} onClick={() => void seat()}><Icon name="users" size={15}/> {busy ? "Seating…" : mine.length ? "Seat Again" : "Seat Students"}</button>
        </section>
        <section className="panel" style={{ padding: 16, marginBottom: 16 }}>
            <div className="field"><span>Exam rooms (seats = room capacity)</span>
                <div className="gen-check-list">{available.map(r => <label key={r.id}><input type="checkbox" checked={picked.has(r.id)} onChange={() => flip(r.id)}/> {r.name} <small>({r.capacity})</small></label>)}</div>
            </div>
            {byRoom.length > 0 && <div className="seat-room-cards" style={{ marginTop: 14 }}>{byRoom.map(({ room, list }) => {
                const cap = Number(rooms.find(r => r.name === room)?.capacity || list.length);
                return <button type="button" key={room} className="seat-room-card" style={{ textAlign: "left", cursor: "pointer", outline: roomFilter === room ? "2px solid var(--dp-primary)" : "none" }} onClick={() => setRoomFilter(roomFilter === room ? "" : room)}>
                    <h3>{room}</h3>
                    <p><b>{list.length}</b> of {cap} seats</p>
                    <p>{[...new Set(list.map(s => className(s.classId)))].join(", ")}</p>
                    <div className="seat-bar"><i style={{ width: `${Math.min(100, list.length / Math.max(1, cap) * 100)}%` }}/></div>
                </button>;
            })}</div>}
        </section>
        <DataTable rows={rows} columns={columns} viewRef={shown} title="Exam Seating" selectable={false} initialSort={{ key: "room", dir: "asc" }}
            emptyText={classIds.length ? "Students are not seated yet. Choose the rooms and press Seat Students." : "This exam has no papers yet. Generate the schedule on Exam Schedules first."}/>
    </div>;
}
