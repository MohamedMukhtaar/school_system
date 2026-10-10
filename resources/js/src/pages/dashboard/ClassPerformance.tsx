import { pct } from "../../lib/analytics";
import CardHeader from "./CardHeader";
import { DashboardData } from "./useDashboardData";

/** Average score per class for the latest exam with marks. */
export default function ClassPerformance({ data }: { data: DashboardData }) {
    return <section className="card">
        <CardHeader icon="chart" tone="primary" title="Class Performance"><span className="card-sub">{data.exam?.name}</span></CardHeader>
        <div className="card-body perf-list">
            {data.classPerf.map(c => <div key={c.name} className="perf-row">
                <span>{c.name}</span>
                <div className="progress"><i style={{ width: `${c.avg}%` }} className={c.avg < 60 ? "low" : c.avg < 70 ? "mid" : ""}/></div>
                <b>{pct(c.avg)}</b>
            </div>)}
        </div>
    </section>;
}
