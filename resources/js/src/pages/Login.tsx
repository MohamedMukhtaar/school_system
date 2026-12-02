import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLogin } from "../hooks/useAuth";
import Icon from "../components/Icon";

const REMEMBERED_EMAIL = "remembered_email";
const resolveLoginTheme = (): "light" | "dark" => {
    const saved = localStorage.getItem("school-theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

/** A single school account entry point; the server resolves each user's actual role. */
export default function Login() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const login = useLogin();
    const [email, setEmail] = useState(() => localStorage.getItem(REMEMBERED_EMAIL) || "");
    const [remember, setRemember] = useState(() => !!localStorage.getItem(REMEMBERED_EMAIL));
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [theme, setTheme] = useState<"light" | "dark">(resolveLoginTheme);

    // Login is outside AppShell, so it owns a visible appearance control too.
    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        localStorage.setItem("school-theme", theme);
    }, [theme]);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const response = await login.mutateAsync({ email, password, rememberMe: remember });
        if (remember) localStorage.setItem(REMEMBERED_EMAIL, email);
        else localStorage.removeItem(REMEMBERED_EMAIL);
        const requested = searchParams.get("redirect");
        const requestedPath = requested ? decodeURIComponent(requested) : "";
        const isStudent = response.data.user.roles?.some(role => role.name.toLowerCase() === "student");
        // A student has a focused portal. Do not send a first-time student to
        // the staff dashboard (or an admin route they cannot open).
        const studentRoute = requestedPath.startsWith("/student/online-exams") || requestedPath === "/profile";
        const destination = isStudent && !studentRoute ? "/student/online-exams" : requestedPath || "/dashboard";
        navigate(destination, { replace: true });
    };

    return <main className="login-screen">
        <button className="login-theme-toggle" type="button" onClick={() => setTheme(current => current === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
            <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span><span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
        </button>
        <section className="login-card" aria-labelledby="login-title">
            <div className="login-brand">
                <span className="login-brand-mark"><Icon name="school" size={26}/></span>
                <div><b>Al Masal School</b><small>School Management</small></div>
            </div>
            <header className="login-heading">
                <h1 id="login-title">Welcome Back!</h1>
                <p>Sign in to your Al Masal School account</p>
            </header>
            {login.error && <div className="login-alert" role="alert"><Icon name="alert" size={18}/><div><b>Unable to sign in</b><span>{(login.error as Error).message || "Sign in failed. Please check your details."}</span></div></div>}
            <form className="login-form" onSubmit={handleSubmit}>
                <label>
                    <span>Email or Username</span>
                    <div><Icon name="mail" size={18}/><input type="text" value={email} onChange={event => setEmail(event.target.value)} autoComplete="username" required placeholder="you@example.com or student username"/></div>
                </label>
                <label>
                    <span>Password</span>
                    <div>
                        <Icon name="lock" size={18}/>
                        <input type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required placeholder="Enter your password"/>
                        <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}><Icon name="eye" size={18}/></button>
                    </div>
                </label>
                <label className="remember-check"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)}/><span>Remember me on this device</span></label>
                <button className="login-submit" type="submit" disabled={login.isPending}>{login.isPending ? "Signing in…" : "Sign In"}</button>
            </form>
            <p className="login-help">Use the email or username and password assigned to your school account.</p>
        </section>
    </main>;
}
