import { useLocation, useNavigate } from "react-router-dom";
import { useT } from "../lib/i18n";
import Icon from "../components/Icon";

const Unauthorized = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { tr } = useT();
    return <main className="access-denied-page">
        <section className="access-denied-card" aria-labelledby="access-denied-title">
            <div className="access-denied-code">401</div>
            <div className="access-denied-icon"><Icon name="shield" size={28}/></div>
            <h1 id="access-denied-title">{tr("Access restricted")}</h1>
            <p>{tr("You do not have permission to open this page.")}</p>
            <small>{tr(`Requested page: ${location.pathname}`)}</small>
            <div className="access-denied-actions">
                <button className="btn btn-secondary" onClick={() => navigate(-1)}><Icon name="arrowLeft" size={16}/> {tr("Go back")}</button>
                <button className="btn btn-primary" onClick={() => navigate("/profile")}><Icon name="user" size={16}/> {tr("My profile")}</button>
            </div>
        </section>
    </main>;
};

export default Unauthorized;
