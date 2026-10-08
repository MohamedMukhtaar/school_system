import { FormEvent, useState } from "react";
import { useSelector } from "react-redux";
import { Navigate, useNavigate } from "react-router-dom";
import { IRootState } from "../store";
import { useLogout, useUnlock } from "../hooks/useAuth";
import Icon from "../components/Icon";

/** Lock screen: the session stays signed in, but the user must re-enter their password to continue. */
export default function LockScreen() {
    const navigate = useNavigate();
    const { user, isAuthenticated, isLocked } = useSelector((state: IRootState) => state.auth);
    const unlock = useUnlock();
    const logout = useLogout();
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    if (!isAuthenticated) return <Navigate to="/auth/login" replace/>;
    if (!isLocked && !unlock.isPending) return <Navigate to="/dashboard" replace/>;

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        try { await unlock.mutateAsync(password); navigate("/dashboard", { replace: true }); }
        catch { setPassword(""); }
    };

    return <div className="login-screen lock-screen">
        <main className="login-layout"><section className="login-art"><img src="/assets/img/login.svg" alt=""/></section>
            <section className="login-card lock-card">
                <img className="lock-avatar" src="/assets/img/profiles/avatar-01.jpg" alt=""/>
                <h1>{user?.name || "Welcome back"}</h1>
                <p>Screen locked — enter your password to continue</p>
                <form className="login-form" onSubmit={submit}>
                    <label><span>Password</span><div><Icon name="lock" size={18}/><input autoFocus type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required placeholder="Enter your password"/><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}><Icon name="eye" size={18}/></button></div></label>
                    {unlock.error && <p className="auth-error">{(unlock.error as Error).message || "Incorrect password."}</p>}
                    <button className="login-submit" type="submit" disabled={unlock.isPending || !password}>{unlock.isPending ? "Unlocking..." : "Unlock"}</button>
                </form>
                <button type="button" className="lock-switch" onClick={() => logout.mutate()} disabled={logout.isPending}>Not you? Sign in as a different user</button>
            </section>
        </main>
    </div>;
}
