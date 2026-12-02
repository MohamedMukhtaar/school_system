import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLogin } from "../hooks/useAuth";
import { applyLanguageDocument, normalizeLang, useT } from "../lib/i18n";
import LanguageMenu from "../components/shell/LanguageMenu";
import { LANGUAGES } from "../components/shell/languages";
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
    const { lang, tr } = useT();
    const activeLanguage = LANGUAGES.find(item => item.code === lang) || LANGUAGES[0];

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
        const isParent = response.data.user.roles?.some(role => role.name.toLowerCase() === "parent");
        // Students and parents have focused portals. Do not send them to a stale
        // staff/admin redirect URL they cannot open after signing in.
        const studentRoute = requestedPath.startsWith("/student/online-exams") || requestedPath === "/profile";
        const parentRoute = requestedPath === "/dashboard" || requestedPath.startsWith("/parent/") || requestedPath === "/profile";
        const destination = isStudent && !studentRoute
            ? "/student/online-exams"
            : isParent && !parentRoute
                ? "/dashboard"
                : requestedPath || "/dashboard";
        navigate(destination, { replace: true });
    };

    return <main className="login-screen">
        <div className="login-top-controls">
            <LanguageMenu language={activeLanguage} setLanguage={item => applyLanguageDocument(normalizeLang(item.code))}/>
            <button className="login-theme-toggle login-theme-inline" type="button" onClick={() => setTheme(current => current === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
                <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span><span>{theme === "dark" ? tr("Light mode") : tr("Dark mode")}</span>
            </button>
        </div>
        <section className="login-card" aria-labelledby="login-title">
            <div className="login-brand">
                <span className="login-brand-mark"><Icon name="school" size={26}/></span>
                <div><b>{tr("Al Masal School")}</b><small>{tr("School Management")}</small></div>
            </div>
            <header className="login-heading">
                <h1 id="login-title">{tr("Welcome Back!")}</h1>
                <p>{tr("Sign in to your Al Masal School account")}</p>
            </header>
            {login.error && <div className="login-alert" role="alert"><Icon name="alert" size={18}/><div><b>{tr("Unable to sign in")}</b><span>{(login.error as Error).message || tr("Sign in failed. Please check your details.")}</span></div></div>}
            <form className="login-form" onSubmit={handleSubmit}>
                <label>
                    <span>{tr("Email or Username")}</span>
                    <div><Icon name="mail" size={18}/><input type="text" value={email} onChange={event => setEmail(event.target.value)} autoComplete="username" required placeholder={tr("you@example.com or student username")}/></div>
                </label>
                <label>
                    <span>{tr("Password")}</span>
                    <div>
                        <Icon name="lock" size={18}/>
                        <input type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required placeholder={tr("Enter your password")}/>
                        <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}><Icon name="eye" size={18}/></button>
                    </div>
                </label>
                <label className="remember-check"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)}/><span>{tr("Remember me on this device")}</span></label>
                <button className="login-submit" type="submit" disabled={login.isPending}>{login.isPending ? tr("Signing in…") : tr("Sign In")}</button>
            </form>
            <p className="login-help">{tr("Use the email or username and password assigned to your school account.")}</p>
        </section>
    </main>;
}
