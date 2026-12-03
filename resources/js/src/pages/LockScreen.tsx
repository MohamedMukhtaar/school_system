import { FormEvent, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useNavigate } from "react-router-dom";
import { IRootState } from "../store";
import { useCheckLock, useLogout, useUnlock } from "../hooks/useAuth";
import Icon from "../components/Icon";
import { authService } from "../services/auth";
import { updateUser } from "../store/authSlice";

type DisplayTheme = "light" | "dark";
type LockMethod = "pin" | "login_password";

const resolveTheme = (): DisplayTheme => {
    const saved = localStorage.getItem("school-theme");
    if (saved === "dark") return "dark";
    if (saved === "light") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

const errorMessage = (error: any) => error?.message || error?.errors?.pin?.[0] || "Something went wrong. Please try again.";
const clock = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

/** A locked session only opens with the saved PIN or the explicitly chosen sign-in password. */
export default function LockScreen() {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { user, isAuthenticated, isLocked } = useSelector((state: IRootState) => state.auth);
    const unlock = useUnlock();
    const logout = useLogout();
    const requestLogout = logout.mutate;
    const lockCheck = useCheckLock(!!isAuthenticated);
    const [secret, setSecret] = useState("");
    const [showSecret, setShowSecret] = useState(false);
    const [theme, setTheme] = useState<DisplayTheme>(() => user?.preferences?.theme === "dark"
        ? "dark"
        : user?.preferences?.theme === "light" ? "light" : resolveTheme());
    const [themeChanged, setThemeChanged] = useState(false);
    const [setupMethod, setSetupMethod] = useState<LockMethod>("pin");
    const [loginPassword, setLoginPassword] = useState("");
    const [pin, setPin] = useState("");
    const [pinConfirmation, setPinConfirmation] = useState("");
    const [setupError, setSetupError] = useState("");
    const [settingUp, setSettingUp] = useState(false);
    const [remaining, setRemaining] = useState(10 * 60);
    const logoutStarted = useRef(false);
    const lockState = lockCheck.data?.data;
    const serverLocked = !!lockState?.is_locked;
    const requiresSetup = (lockState?.lock_method || "setup") === "setup";
    const lockMethod = lockState?.lock_method === "login_password" ? "login_password" : "pin";

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        localStorage.setItem("school-theme", theme);
    }, [theme]);

    useEffect(() => {
        if (!isLocked && !serverLocked) return;

        const timeoutSeconds = Math.max(1, lockState?.lock_timeout_minutes || 10) * 60;
        const lockedAt = lockState?.locked_at ? lockState.locked_at * 1000 : Date.now();
        const tick = () => {
            const next = Math.max(0, Math.ceil((lockedAt + timeoutSeconds * 1000 - Date.now()) / 1000));
            setRemaining(next);
            if (next === 0 && !logoutStarted.current) {
                logoutStarted.current = true;
                requestLogout();
            }
        };

        logoutStarted.current = false;
        tick();
        const interval = window.setInterval(tick, 1000);
        return () => window.clearInterval(interval);
    }, [isLocked, lockState?.is_locked, lockState?.locked_at, lockState?.lock_timeout_minutes, requestLogout]);

    if (!isAuthenticated) return <Navigate to="/auth/login" replace/>;
    if (lockCheck.isLoading) return <div className="app-loading">Loading...</div>;
    if (!isLocked && !serverLocked && !unlock.isPending) return <Navigate to="/dashboard" replace/>;

    const finishUnlock = async () => {
        // Preferences cannot be written while the token is locked. Save a mode
        // selected on this screen immediately after a successful unlock.
        if (themeChanged && user) {
            try {
                await authService.updatePreferences({ theme });
                dispatch(updateUser({ ...user, preferences: { ...user.preferences, theme } }));
            } catch {
                // The selected local theme remains active even if saving fails.
            }
        }
        navigate("/dashboard", { replace: true });
    };

    const submitUnlock = async (event: FormEvent) => {
        event.preventDefault();
        try {
            await unlock.mutateAsync(secret);
            await finishUnlock();
        } catch {
            setSecret("");
        }
    };

    const submitSetup = async (event: FormEvent) => {
        event.preventDefault();
        setSetupError("");
        if (setupMethod === "pin" && pin !== pinConfirmation) {
            setSetupError("Lock PIN confirmation does not match.");
            return;
        }
        if (setupMethod === "pin" && !/^\d{4,12}$/.test(pin)) {
            setSetupError("Lock PIN must contain 4 to 12 digits.");
            return;
        }

        setSettingUp(true);
        try {
            await authService.setLockCredential({
                method: setupMethod,
                login_password: loginPassword,
                ...(setupMethod === "pin" ? { pin, pin_confirmation: pinConfirmation } : {}),
            });
            await lockCheck.refetch();
            await unlock.mutateAsync(setupMethod === "pin" ? pin : loginPassword);
            await finishUnlock();
        } catch (error) {
            setSetupError(errorMessage(error));
        } finally {
            setSettingUp(false);
        }
    };

    return <div className="login-screen lock-screen">
        <button className="login-theme-toggle" type="button" onClick={() => { setTheme(current => current === "dark" ? "light" : "dark"); setThemeChanged(true); }} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
            <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span><span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
        </button>
        <main className="login-layout"><section className="login-art"><img src="/assets/img/login.svg" alt=""/></section>
            <section className="login-card lock-card">
                <img className="lock-avatar" src={user?.profile_image || "/assets/img/profiles/avatar-01.jpg"} alt=""/>
                <h1>{requiresSetup ? "Set up Screen Lock" : (user?.name || "Welcome back")}</h1>
                <p>{requiresSetup ? "Create a separate 4–12 digit Lock PIN, or choose to use your sign-in password." : "Screen locked — enter your lock credential to continue"}</p>
                <p className="lock-timeout"><Icon name="clock" size={14}/> Signed out automatically in <b>{clock(remaining)}</b></p>

                {requiresSetup ? <form className="login-form lock-setup-form" onSubmit={submitSetup}>
                    <div className="lock-methods" role="group" aria-label="Lock credential type">
                        <button type="button" className={setupMethod === "pin" ? "active" : ""} onClick={() => setSetupMethod("pin")}><Icon name="lock" size={15}/> Create Lock PIN</button>
                        <button type="button" className={setupMethod === "login_password" ? "active" : ""} onClick={() => setSetupMethod("login_password")}><Icon name="key" size={15}/> Use sign-in password</button>
                    </div>
                    {setupMethod === "pin" && <><label><span>New Lock PIN</span><div><Icon name="lock" size={18}/><input inputMode="numeric" autoComplete="new-password" type="password" value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, "").slice(0, 12))} required placeholder="4 to 12 digits"/></div></label><label><span>Confirm Lock PIN</span><div><Icon name="lock" size={18}/><input inputMode="numeric" autoComplete="new-password" type="password" value={pinConfirmation} onChange={event => setPinConfirmation(event.target.value.replace(/\D/g, "").slice(0, 12))} required placeholder="Repeat your Lock PIN"/></div></label></>}
                    <label><span>Confirm sign-in password</span><div><Icon name="key" size={18}/><input autoComplete="current-password" type="password" value={loginPassword} onChange={event => setLoginPassword(event.target.value)} required placeholder="Your login password"/></div></label>
                    {setupError && <p className="auth-error">{setupError}</p>}
                    <button className="login-submit" type="submit" disabled={settingUp || !loginPassword || (setupMethod === "pin" && (!pin || !pinConfirmation))}>{settingUp ? "Saving..." : "Save and Unlock"}</button>
                </form> : <form className="login-form" onSubmit={submitUnlock}>
                    <label><span>{lockMethod === "pin" ? "Lock PIN" : "Sign-in password"}</span><div><Icon name="lock" size={18}/><input autoFocus inputMode={lockMethod === "pin" ? "numeric" : undefined} type={showSecret ? "text" : "password"} value={secret} onChange={event => setSecret(lockMethod === "pin" ? event.target.value.replace(/\D/g, "").slice(0, 12) : event.target.value)} autoComplete="current-password" required placeholder={lockMethod === "pin" ? "Enter your Lock PIN" : "Enter your sign-in password"}/><button type="button" onClick={() => setShowSecret(!showSecret)} aria-label={showSecret ? "Hide credential" : "Show credential"} aria-pressed={showSecret}><Icon name="eye" size={18}/></button></div></label>
                    {unlock.error && <p className="auth-error">{errorMessage(unlock.error)}</p>}
                    <button className="login-submit" type="submit" disabled={unlock.isPending || !secret}>{unlock.isPending ? "Unlocking..." : "Unlock"}</button>
                </form>}
                <button type="button" className="lock-switch" onClick={() => logout.mutate()} disabled={logout.isPending}>Not you? Sign in as a different user</button>
            </section>
        </main>
    </div>;
}
