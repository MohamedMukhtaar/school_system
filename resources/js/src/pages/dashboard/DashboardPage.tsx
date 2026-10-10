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
import { usePermission } from "../../hooks/usePermission";

export default function Home() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const { hasPermission } = usePermission();
    const isTeacher = hasPermission("view teacher portal");
    const { data, className, studentName } = useDashboardData();
    if (isTeacher) return <TeacherDashboard/>;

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
