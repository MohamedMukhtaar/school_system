import Icon from "../../components/Icon";
import { IUser } from "../../types";
import { userCode } from "./userForm";

/** Read-only profile view for a single user. */
export default function UserDetails({ user, onBack }: { user: IUser; onBack: () => void }) {
    const role = user.roles?.[0]?.name || "No Role";
    return <div className="record-details">
        <div className="details-heading">
            <div><h1>User Details</h1><p>Complete user account and contact information</p></div>
            <button className="btn btn-light" onClick={onBack}>← Back to users</button>
        </div>
        <section className="details-profile panel">
            <div className="user-cell">
                <img className="details-avatar" src={user.profile_image || "/assets/img/profiles/avatar-01.jpg"} alt=""/>
                <div><h2>{user.name}</h2><p>{userCode(user)} · {user.user_type || "Staff"}</p></div>
            </div>
            <div>
                <span className={`status-pill ${user.status === "inactive" ? "inactive" : ""}`}><i/> {user.status || "Active"}</span>
                <small>Assigned role</small>
                <b>{role}</b>
            </div>
        </section>
        <div className="details-tabs">
            <button className="active"><Icon name="users" size={15}/> Overview</button>
            <button><Icon name="lock" size={15}/> Account Access</button>
            <button><Icon name="logs" size={15}/> Activity</button>
            <button><Icon name="file" size={15}/> Documents</button>
        </div>
        <div className="details-grid">
            <section className="panel detail-card">
                <h3><Icon name="users" size={18}/> Personal Information</h3>
                <div>
                    <dl>
                        <dt>User code</dt><dd>{userCode(user)}</dd>
                        <dt>Full name</dt><dd>{user.name}</dd>
                        <dt>User type</dt><dd>{user.user_type || "Staff"}</dd>
                        <dt>Status</dt><dd>{user.status || "Active"}</dd>
                    </dl>
                    <dl>
                        <dt>Role</dt><dd>{role}</dd>
                        <dt>Created on</dt><dd>{user.created_at ? new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(user.created_at)) : "—"}</dd>
                        <dt>Provider</dt><dd>{user.provider || "System"}</dd>
                    </dl>
                </div>
            </section>
            <section className="panel detail-card">
                <h3>Contact Information</h3>
                <div>
                    <dl>
                        <dt>Phone</dt><dd>{user.phone || "—"}</dd>
                        <dt>Address</dt><dd>{user.address || "Mogadishu, Somalia"}</dd>
                        <dt>Country</dt><dd>Somalia</dd>
                    </dl>
                    <dl>
                        <dt>Email</dt><dd>{user.email}</dd>
                        <dt>City</dt><dd>Mogadishu</dd>
                        <dt>Email verified</dt><dd>{user.email_verified_at ? "Verified" : "Pending"}</dd>
                    </dl>
                </div>
            </section>
        </div>
        <section className="panel detail-card notes-card"><h3>Notes</h3><p>No notes have been added for this user.</p></section>
    </div>;
}
