import { useParams, useLocation } from "react-router-dom";
import { REPORTS } from "./definitions";
import ReportHub from "./components/ReportHub";
import ReportView from "./components/ReportView";
import { LEGACY } from "./constants";

export default function Reports() {
    const { slug } = useParams();
    const { pathname } = useLocation();
    const key = slug || pathname.split("/")[2] || "";
    const report = REPORTS.find(r => r.slug === (LEGACY[key] || key));
    return report ? <ReportView key={report.slug} report={report} /> : <ReportHub />;
}
