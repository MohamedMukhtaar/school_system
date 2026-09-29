import { useSelector } from "react-redux";
import { IRootState } from "../store";
import Icon from "../components/Icon";

const Home = () => {
    const user = useSelector((state: IRootState) => state.auth.user);
    return <>
        <div className="dashboard-welcome school-dashboard-head"><div><h1>Welcome, {user?.name?.split(" ")[0] || "Admin"}</h1><p>Here is today’s school performance overview.</p></div><span>Academic Year <b>2026–2027</b></span></div>
        <div className="school-kpis">
            <article className="kpi-card primary"><span><Icon name="users"/></span><div><small>Total Students</small><strong>1,240</strong><p>All active enrollments</p></div></article>
            <article className="kpi-card"><span><Icon name="users"/></span><div><small>Male Students</small><strong>690</strong><p>55.6% of students</p></div></article>
            <article className="kpi-card"><span><Icon name="users"/></span><div><small>Female Students</small><strong>550</strong><p>44.4% of students</p></div></article>
            <article className="kpi-card"><span><Icon name="roles"/></span><div><small>Teachers</small><strong>54</strong><p>Academic staff</p></div></article>
            <article className="kpi-card"><span><Icon name="school"/></span><div><small>Employees</small><strong>72</strong><p>Administrative staff</p></div></article>
        </div>
        <div className="dashboard-band"><article className="attendance-total present"><small>Present Today</small><strong>1,102</strong><p>88.9% attendance rate</p></article><article className="attendance-total absent"><small>Absent Today</small><strong>138</strong><p>11.1% of enrolled students</p></article><article className="expense-total"><small>Monthly Expenses</small><strong>$9,450</strong><p>September operating expenses</p></article></div>
        <div className="dashboard-main-grid"><section className="panel fee-chart-panel"><div className="panel-heading"><div><h2>Fee Collection Chart</h2><p>Monthly expected and collected fees</p></div><select><option>2026</option></select></div><div className="fee-totals"><div><small>Expected Fees</small><b>$42,500</b></div><div><small>Collected Fees</small><b>$36,700</b></div><div><small>Outstanding Fees</small><b>$5,800</b></div></div><div className="fee-chart">{[[72,60],[78,68],[70,62],[88,77],[82,73],[92,84],[80,71],[95,86],[100,86]].map((bars,index)=><div key={index}><span className="expected" style={{height:`${bars[0]}%`}}/><span className="collected" style={{height:`${bars[1]}%`}}/><small>{["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep"][index]}</small></div>)}</div><div className="chart-key"><span><i className="expected"/>Expected</span><span><i className="collected"/>Collected</span></div></section>
        <section className="panel attendance-summary"><div className="panel-heading"><div><h2>Attendance Summary</h2><p>Today’s student attendance</p></div></div><div className="attendance-ring"><div><strong>88.9%</strong><small>Present</small></div></div><div className="attendance-legend"><p><i className="present"/>Present <b>1,102</b></p><p><i className="absent"/>Absent <b>138</b></p><p><i className="late"/>On Leave <b>24</b></p></div></section></div>
        <div className="dashboard-lists"><section className="panel"><div className="panel-heading"><h2>Upcoming Exams</h2><button>View All</button></div><div className="dashboard-list"><div><span className="date-box"><b>12</b>Oct</span><p><b>Mathematics Midterm</b><small>Grade 8 · 09:00 AM</small></p><em>Scheduled</em></div><div><span className="date-box"><b>13</b>Oct</span><p><b>Biology Practical</b><small>Grade 10 · Laboratory</small></p><em>Scheduled</em></div><div><span className="date-box"><b>14</b>Oct</span><p><b>English Midterm</b><small>Grade 7 · 11:30 AM</small></p><em>Draft</em></div></div></section>
        <section className="panel"><div className="panel-heading"><h2>Recent Payments</h2><button>View All</button></div><div className="dashboard-list payments"><div><span>AM</span><p><b>Ayaan Mohamed</b><small>Tuition Fee · Grade 8</small></p><strong>$450</strong></div><div><span>IA</span><p><b>Ilyas Ahmed</b><small>Transport Fee · Grade 7</small></p><strong>$75</strong></div><div><span>MA</span><p><b>Maryan Ali</b><small>Tuition Fee · Grade 10</small></p><strong>$520</strong></div></div></section>
        <section className="panel"><div className="panel-heading"><h2>Recent Admissions</h2><button>View All</button></div><div className="dashboard-list admissions"><div><span>AH</span><p><b>Ahmed Hassan</b><small>Grade 6 - A</small></p><em>Today</em></div><div><span>FM</span><p><b>Fadumo Mohamed</b><small>Grade 8 - B</small></p><em>Yesterday</em></div><div><span>YA</span><p><b>Yusuf Abdi</b><small>Grade 7 - A</small></p><em>Sep 27</em></div></div></section></div>
    </>;
};

export default Home;
