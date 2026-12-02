import { useSelector } from "react-redux";
import { IRootState } from "../../store";
import { useT } from "../../lib/i18n";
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
import ParentDashboard from "./ParentDashboard";

export default function Home() {
    const user = useSelector((state: IRootState) => state.auth.user);
    // The sidebar and dashboard use the same source of truth: role, not a permission
    // that may have been granted to an administrator in an older installation.
    const isTeacher = !!user?.roles?.some(role => role.name.toLowerCase() === "teacher");
    const isFinanceUser = !!user?.roles?.some(role => ["accountant", "finance"].includes(role.name.toLowerCase()));
    const isParent = !!user?.roles?.some(role => role.name.toLowerCase() === "parent");
    if (isTeacher) return <TeacherDashboard/>;
    if (isParent) return <ParentDashboard/>;
    if (isFinanceUser) return <FinanceDashboard/>;

    return <AdminDashboard firstName={user?.name?.split(" ")[0] || "Admin"}/>;
}

function AdminDashboard({ firstName }: { firstName: string }) {
    const { data, className, studentName } = useDashboardData();
    const { tr } = useT();

    return <div className="dashboard">
        <div className="welcome-row">
            <div>
                <h1>{tr(`Welcome, ${firstName}`)}</h1>
                <p><span className="text-primary fw-bold">{data.today.present + data.today.late}</span> {tr("Students")} • {data.latest ? formatDate(data.latest) : tr("Today")}</p>
            </div>
            <div className="welcome-chip"><Icon name="calendar" size={15}/> {tr("Academic Year")} <b>{ACADEMIC_YEAR}</b></div>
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
