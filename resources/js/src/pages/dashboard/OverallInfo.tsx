import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import { pct } from "../../lib/analytics";
import CardHeader from "./CardHeader";
import { DashboardData } from "./useDashboardData";

/** Headcounts plus the male / female students overview ring. */
export default function OverallInfo({ data }: { data: DashboardData }) {
    const genderTotal = Math.max(1, data.male + data.female);
    return <section className="card">
        <CardHeader icon="dashboard" tone="info" title="Overall Information"/>
        <div className="card-body">
            <div className="info-items">
                <div className="info-item"><Icon name="users" size={22}/><p>Students</p><h5>{data.active.length}</h5></div>
                <div className="info-item orange"><Icon name="roles" size={22}/><p>Teachers</p><h5>{data.teachers.length}</h5></div>
                <div className="info-item teal"><Icon name="school" size={22}/><p>Staff</p><h5>{data.staff.length}</h5></div>
            </div>
        </div>
        <div className="card-footer">
            <div className="footer-title"><h5>Students Overview</h5><Link to="/reports/enrollment">View Report</Link></div>
            <div className="overview-row">
                <div className="radial" style={{ background: `conic-gradient(#fe9f43 0 ${data.male / genderTotal * 100}%, #0e9384 0 100%)` }}>
                    <div><b>{data.active.length}</b><small>Total</small></div>
                </div>
                <div className="overview-stat">
                    <h4>{data.male}</h4><p className="text-primary">Male</p>
                    <span className="badge badge-soft-primary">{pct(data.male / genderTotal * 100, 0)}</span>
                </div>
                <div className="overview-stat">
                    <h4>{data.female}</h4><p className="text-teal">Female</p>
                    <span className="badge badge-soft-teal">{pct(data.female / genderTotal * 100, 0)}</span>
                </div>
            </div>
        </div>
    </section>;
}
