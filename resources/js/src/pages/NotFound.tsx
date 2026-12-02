import { Link } from "react-router-dom";
import { useT } from "../lib/i18n";

const NotFound = () => {
    const { tr } = useT();
    return (
        <div className="app-card">
            <h2>{tr("Page not found")}</h2>
            <p>{tr("The page you requested does not exist.")}</p>
            <Link className="app-button" to="/dashboard">
                {tr("Back to dashboard")}
            </Link>
        </div>
    );
};

export default NotFound;
