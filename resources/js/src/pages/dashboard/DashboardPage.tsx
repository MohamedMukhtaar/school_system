import { useSelector } from "react-redux";
import { IRootState } from "../../store";
import Icon from "../../components/Icon";
import { ACADEMIC_YEAR, formatDate } from "../../lib/schoolData";
import { useDashboardData } from "./useDashboardData";
import KpiCards from "./KpiCards";
import FinanceTiles from "./FinanceTiles";
import AttendanceOverview from "./AttendanceOverview";
import OverallInfo from "./OverallInfo";
import { NeedsAttention, RecentAdmissions, TopStudents } from "./StudentLists";
import RecentPayments from "./RecentPayments";
import ClassPerformance from "./ClassPerformance";
import TeacherDashboard from "../teacher/TeacherDashboard";
import FinanceDashboard from "./FinanceDashboard";

export default function Home() {
    const user = useSelector((state: IRootState) => state.auth.user);
    // The sidebar and dashboard use the same source of truth: role, not a permission
    // that may have been granted to an administrator in an older installation.
    const isTeacher = !!user?.roles?.some(role => role.name.toLowerCase() === "teacher");
    const isFinanceUser = !!user?.roles?.some(role => ["accountant", "finance"].includes(role.name.toLowerCase()));
    const { data, className, studentName } = useDashboardData();
    if (isTeacher) return <TeacherDashboard/>;
    if (isFinanceUser) return <FinanceDashboard/>;

    return <div className="dashboard">
        <div className="welcome-row">
            <div>
                <h1>Welcome, {user?.name?.split(" ")[0] || "Admin"}</h1>
                <p>You have <span className="text-primary fw-bold">{data.today.present + data.today.late}</span> students present on {data.latest ? formatDate(data.latest) : "the last school day"}</p>
            </div>
            <div className="welcome-chip"><Icon name="calendar" size={15}/> Academic Year <b>{ACADEMIC_YEAR}</b></div>
        </div>

        <KpiCards data={data}/>
        <FinanceTiles data={data}/>

        <div className="dash-grid main">
            <AttendanceOverview data={data}/>
            <OverallInfo data={data}/>
        </div>

        <div className="dash-grid thirds">
            <TopStudents data={data} className={className}/>
            <NeedsAttention data={data} className={className}/>
            <RecentAdmissions data={data} className={className}/>
        </div>

        <div className="dash-grid halves">
            <RecentPayments data={data} studentName={studentName}/>
            <ClassPerformance data={data}/>
        </div>
    </div>;
}
