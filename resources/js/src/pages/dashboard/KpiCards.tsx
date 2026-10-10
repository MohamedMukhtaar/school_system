import Icon, { IconName } from "../../components/Icon";
import { pct } from "../../lib/analytics";
import { DashboardData } from "./useDashboardData";

/** Coloured headline widgets: students, teachers & staff, classes, attendance rate. */
export default function KpiCards({ data }: { data: DashboardData }) {
    const widgets = [
        { tone: "primary", icon: "users" as IconName, label: "Total Students", value: data.active.length.toLocaleString(), badge: `+${data.newAdmissions} new` },
        { tone: "secondary", icon: "roles" as IconName, label: "Teachers & Staff", value: `${data.teachers.length + data.staff.length}`, badge: `${data.teachers.length} teachers` },
        { tone: "teal", icon: "school" as IconName, label: "Classes", value: `${data.classes.length}`, badge: `${new Set(data.classes.map(c => c.level)).size} levels` },
        { tone: "info", icon: "calendar" as IconName, label: "Attendance Rate", value: pct(data.rate), badge: `${data.rateChange >= 0 ? "+" : ""}${data.rateChange.toFixed(1)}%` },
    ];
    return <div className="dash-row sale-row">
        {widgets.map(w => <div key={w.label} className={`sale-widget bg-${w.tone}`}>
            <span className="sale-icon"><Icon name={w.icon} size={22}/></span>
            <div>
                <p>{w.label}</p>
                <div className="sale-value"><h4>{w.value}</h4><span className="badge badge-soft-light">{w.badge}</span></div>
            </div>
        </div>)}
    </div>;
}
