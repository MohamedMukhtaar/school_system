import { Link } from "react-router-dom";

const NotFound = () => {
    return (
        <div className="app-card">
            <h2>Page not found</h2>
            <p>The page you requested does not exist.</p>
            <Link className="app-button" to="/dashboard">
                Back to dashboard
            </Link>
        </div>
    );
};

export default NotFound;
