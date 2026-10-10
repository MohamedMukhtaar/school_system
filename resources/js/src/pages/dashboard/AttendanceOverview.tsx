import { useState } from "react";
import { formatDate } from "../../lib/schoolData";
import CardHeader from "./CardHeader";
import { Range, shortDate } from "./dashboardUtils";
import { DashboardData } from "./useDashboardData";

const RANGES: [Range, string][] = [[5, "1W"], [10, "2W"], [20, "1M"]];
const gridSteps = [1, 0.75, 0.5, 0.25, 0];

/** Stacked attendance bar chart with a 1W / 2W / 1M range switch. */
export default function AttendanceOverview({ data }: { data: DashboardData }) {
    const [range, setRange] = useState<Range>(10);
    const series = data.series.slice(-range);
    const peak = Math.max(1, ...series.map(d => d.present + d.late + d.absent + d.excused));

    return <section className="card">
        <CardHeader icon="chart" tone="primary" title="Attendance Overview">
            <div className="btn-group">
                {RANGES.map(([n, l]) => <button key={n} className={range === n ? "active" : ""} onClick={() => setRange(n)}>{l}</button>)}
            </div>
        </CardHeader>
        <div className="card-body">
            <div className="chart-totals">
                <div><p><i className="dot primary-light"/>Present</p><h4>{series.reduce((a, d) => a + d.present + d.late, 0).toLocaleString()}</h4></div>
                <div><p><i className="dot primary"/>Absent</p><h4>{series.reduce((a, d) => a + d.absent, 0).toLocaleString()}</h4></div>
                <div><p><i className="dot secondary"/>Excused</p><h4>{series.reduce((a, d) => a + d.excused, 0).toLocaleString()}</h4></div>
            </div>
            <div className="stack-chart">
                <div className="stack-grid">{gridSteps.map(s => <span key={s}><em>{Math.round(peak * s)}</em></span>)}</div>
                <div className="stack-bars">
                    {series.map(d => {
                        const total = d.present + d.late + d.absent + d.excused;
                        return <div key={d.date} className="stack-col" title={`${formatDate(d.date)}: ${d.present + d.late} present, ${d.absent} absent, ${d.excused} excused`}>
                            <div className="stack" style={{ height: `${total / peak * 100}%` }}>
                                <i className="excused" style={{ flex: d.excused }}/>
                                <i className="absent" style={{ flex: d.absent }}/>
                                <i className="present" style={{ flex: d.present + d.late }}/>
                            </div>
                            <small>{shortDate(d.date)}</small>
                        </div>;
                    })}
                </div>
            </div>
        </div>
    </section>;
}
