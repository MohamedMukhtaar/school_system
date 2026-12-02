import { Link } from "react-router-dom";
import { useT } from "../../lib/i18n";
import Icon from "../../components/Icon";
import { ACADEMIC_YEAR, PERIODS } from "../../lib/schoolData";
import { useTeacherContext } from "./useTeacherContext";

export default function TeacherDashboard() {
    const { user, teacher, assignments, classes, students, slots } = useTeacherContext();
    const { tr } = useT();
    const todayName = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(new Date());
    const today = slots.filter(slot => slot.day === todayName).sort((a, b) => a.period - b.period);
    const className = (id: string) => classes.find(item => item.id === id)?.name || id;

    if (!teacher) return <div className="panel teacher-link-warning"><h2>{tr("Teacher account is not linked")}</h2><p>Create or update the teacher using the same email as this user account ({user?.email}).</p></div>;

    return <div className="dashboard teacher-portal">
        <div className="welcome-row">
            <div><h1>{tr(`Welcome, ${teacher.name}`)}</h1><p>{tr("Your assigned teaching work for the current academic year.")}</p></div>
            <div className="welcome-chip"><Icon name="calendar" size={15}/> {tr("Academic Year")} <b>{ACADEMIC_YEAR}</b></div>
        </div>
        <div className="metric-grid">
            <article className="metric-card"><span className="metric-icon blue"><Icon name="school"/></span><div><small>{tr("Assigned Classes")}</small><strong>{classes.length}</strong><p>{assignments.length} {tr("Subjects")}</p></div></article>
            <article className="metric-card"><span className="metric-icon violet"><Icon name="users"/></span><div><small>{tr("Students")}</small><strong>{students.length}</strong><p>{tr("In assigned classes")}</p></div></article>
            <article className="metric-card"><span className="metric-icon green"><Icon name="clock"/></span><div><small>{tr("Today's Lessons")}</small><strong>{today.length}</strong><p>{todayName}</p></div></article>
            <article className="metric-card"><span className="metric-icon coral"><Icon name="book"/></span><div><small>{tr("Weekly Lessons")}</small><strong>{slots.length}</strong><p>{tr("Current timetable")}</p></div></article>
        </div>
        <section className="panel teacher-schedule">
            <div className="panel-heading"><div><h2>{tr("Today's Teaching Schedule")}</h2><p>{tr("Only your scheduled lessons are shown.")}</p></div><Link className="btn btn-light" to="/academics/teacher-timetable">{tr("Weekly Timetable")}</Link></div>
            <div className="table-wrap"><table><thead><tr><th>{tr("Time")}</th><th>{tr("Class")}</th><th>{tr("Subject")}</th><th>{tr("Room")}</th></tr></thead><tbody>
                {today.map(slot => <tr key={slot.id}><td>{slot.startTime || PERIODS[slot.period]?.time}</td><td><b>{className(slot.classId)}</b></td><td>{slot.subject}</td><td>{slot.room || "—"}</td></tr>)}
                {!today.length && <tr><td colSpan={4} className="dt-empty">{tr("No lessons scheduled for today.")}</td></tr>}
            </tbody></table></div>
        </section>
        <section className="teacher-quick-links">
            <Link to="/teacher/classes"><Icon name="school"/> {tr("My Classes")}</Link>
            <Link to="/attendance/students"><Icon name="check"/> {tr("Take Attendance")}</Link>
            <Link to="/exams/results"><Icon name="edit"/> {tr("Enter Marks")}</Link>
        </section>
    </div>;
}
