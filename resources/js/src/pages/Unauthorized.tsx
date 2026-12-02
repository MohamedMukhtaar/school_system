import { useLocation, useNavigate } from "react-router-dom";
import Icon from "../components/Icon";

const Unauthorized = () => {
    const navigate = useNavigate();
    const location = useLocation();
    return <main className="access-denied-page">
        <section className="access-denied-card" aria-labelledby="access-denied-title">
            <div className="access-denied-code">401</div>
            <div className="access-denied-icon"><Icon name="shield" size={28}/></div>
            <h1 id="access-denied-title">Access restricted</h1>
            <p>You do not have permission to open this page.</p>
            <small>Requested page: {location.pathname}</small>
            <div className="access-denied-actions">
                <button className="btn btn-secondary" onClick={() => navigate(-1)}><Icon name="arrowLeft" size={16}/> Go back</button>
                <button className="btn btn-primary" onClick={() => navigate("/profile")}><Icon name="user" size={16}/> My profile</button>
            </div>
        </section>
    </main>;
};

export default Unauthorized;
