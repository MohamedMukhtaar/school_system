import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import { ACADEMIC_YEAR, PERIODS } from "../../lib/schoolData";
import { useTeacherContext } from "./useTeacherContext";

export default function TeacherDashboard() {
    const { user, teacher, assignments, classes, students, slots } = useTeacherContext();
    const todayName = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(new Date());
    const today = slots.filter(slot => slot.day === todayName).sort((a, b) => a.period - b.period);
    const className = (id: string) => classes.find(item => item.id === id)?.name || id;

    if (!teacher) return <div className="panel teacher-link-warning"><h2>Teacher account is not linked</h2><p>Create or update the teacher using the same email as this user account ({user?.email}).</p></div>;

    return <div className="dashboard teacher-portal">
        <div className="welcome-row">
            <div><h1>Welcome, {teacher.name}</h1><p>Your assigned teaching work for the current academic year.</p></div>
            <div className="welcome-chip"><Icon name="calendar" size={15}/> Academic Year <b>{ACADEMIC_YEAR}</b></div>
        </div>
        <div className="metric-grid">
            <article className="metric-card"><span className="metric-icon blue"><Icon name="school"/></span><div><small>Assigned Classes</small><strong>{classes.length}</strong><p>{assignments.length} subject assignment{assignments.length === 1 ? "" : "s"}</p></div></article>
            <article className="metric-card"><span className="metric-icon violet"><Icon name="users"/></span><div><small>Students</small><strong>{students.length}</strong><p>In assigned classes</p></div></article>
            <article className="metric-card"><span className="metric-icon green"><Icon name="clock"/></span><div><small>Today's Lessons</small><strong>{today.length}</strong><p>{todayName}</p></div></article>
            <article className="metric-card"><span className="metric-icon coral"><Icon name="book"/></span><div><small>Weekly Lessons</small><strong>{slots.length}</strong><p>Current timetable</p></div></article>
        </div>
        <section className="panel teacher-schedule">
            <div className="panel-heading"><div><h2>Today's Teaching Schedule</h2><p>Only your scheduled lessons are shown.</p></div><Link className="btn btn-light" to="/academics/teacher-timetable">Weekly Timetable</Link></div>
            <div className="table-wrap"><table><thead><tr><th>Time</th><th>Class</th><th>Subject</th><th>Room</th></tr></thead><tbody>
                {today.map(slot => <tr key={slot.id}><td>{slot.startTime || PERIODS[slot.period]?.time}</td><td><b>{className(slot.classId)}</b></td><td>{slot.subject}</td><td>{slot.room || "—"}</td></tr>)}
                {!today.length && <tr><td colSpan={4} className="dt-empty">No lessons scheduled for today.</td></tr>}
            </tbody></table></div>
        </section>
        <section className="teacher-quick-links">
            <Link to="/teacher/classes"><Icon name="school"/> My Classes</Link>
            <Link to="/attendance/students"><Icon name="check"/> Take Attendance</Link>
            <Link to="/exams/results"><Icon name="edit"/> Enter Marks</Link>
        </section>
    </div>;
}
