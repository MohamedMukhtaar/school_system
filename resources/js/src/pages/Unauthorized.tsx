import { Link } from "react-router-dom";

const Unauthorized = () => {
    return (
        <div className="app-card">
            <h2>Unauthorized</h2>
            <p>You do not have permission to view this page.</p>
            <Link className="app-button" to="/dashboard">
                Back to dashboard
            </Link>
        </div>
    );
};

export default Unauthorized;
