import { useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { IRootState } from "../../store";
import { useLock, useLogout } from "../../hooks/useAuth";
import Icon from "../Icon";

export default function ProfileMenu() {
    const [profileOpen, setProfileOpen] = useState(false);
    const user = useSelector((state: IRootState) => state.auth.user);
    const navigate = useNavigate();
    const logout = useLogout();
    const lock = useLock();
    // locks the session on the server; the app then shows the lock screen until the password is entered
    const lockScreen = () => {
        setProfileOpen(false);
        lock.mutate("", { onSuccess: () => navigate("/auth/lock-screen", { replace: true }) });
    };
    const handleLogout = async () => {
        await logout.mutateAsync();
        navigate("/auth/login");
    };

    return <div className="profile-wrap">
        <button className="profile-button header-profile" onClick={() => setProfileOpen(!profileOpen)}>
            <img src={user?.profile_image || "/assets/img/profiles/avatar-01.jpg"} alt={user?.name || "User"}/>
            <span className="profile-copy"><b>{user?.name || "Admin"}</b><small>{user?.roles?.[0]?.name || "admin"}</small></span>
        </button>
        {profileOpen && <div className="profile-menu dreampos-profile">
            <div className="profile-summary">
                <img src={user?.profile_image || "/assets/img/profiles/avatar-01.jpg"} alt=""/>
                <div><b>{user?.name || "Admin User"}</b><small>{user?.roles?.[0]?.name || "Administrator"}</small></div>
            </div>
            <button onClick={() => { setProfileOpen(false); navigate("/profile"); }}><Icon name="user" size={15}/> My Profile</button>
            <button onClick={lockScreen} disabled={lock.isPending}><Icon name="lock" size={15}/> Lock Screen</button>
            <button onClick={() => { setProfileOpen(false); navigate("/settings"); }}><Icon name="settings" size={15}/> Settings</button>
            <hr/>
            <button className="logout-button" onClick={handleLogout} disabled={logout.isPending}>↪ &nbsp; {logout.isPending ? "Signing out..." : "Logout"}</button>
        </div>}
    </div>;
}
