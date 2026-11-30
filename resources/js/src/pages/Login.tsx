import { FormEvent, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLogin } from "../hooks/useAuth";
import Icon from "../components/Icon";

const REMEMBERED_EMAIL = "remembered_email";

/** A single school account entry point; the server resolves each user's actual role. */
export default function Login() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const login = useLogin();
    const [email, setEmail] = useState(() => localStorage.getItem(REMEMBERED_EMAIL) || "");
    const [remember, setRemember] = useState(() => !!localStorage.getItem(REMEMBERED_EMAIL));
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const redirect = searchParams.get("redirect") || "/dashboard";
        await login.mutateAsync({ email, password, rememberMe: remember });
        if (remember) localStorage.setItem(REMEMBERED_EMAIL, email);
        else localStorage.removeItem(REMEMBERED_EMAIL);
        navigate(decodeURIComponent(redirect), { replace: true });
    };

    return <main className="login-screen">
        <section className="login-card" aria-labelledby="login-title">
            <div className="login-brand">
                <span className="login-brand-mark"><Icon name="school" size={26}/></span>
                <div><b>Al Masal School</b><small>School Management</small></div>
            </div>
            <header className="login-heading">
                <h1 id="login-title">Welcome Back!</h1>
                <p>Sign in to your Al Masal School account</p>
            </header>
            <form className="login-form" onSubmit={handleSubmit}>
                <label>
                    <span>Email Address</span>
                    <div><Icon name="mail" size={18}/><input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required placeholder="you@example.com"/></div>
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
                {login.error && <p className="auth-error">{(login.error as Error).message || "Sign in failed. Please check your details."}</p>}
                <button className="login-submit" type="submit" disabled={login.isPending}>{login.isPending ? "Signing in…" : "Sign In"}</button>
            </form>
            <p className="login-help">Use the same email and password assigned to your school account.</p>
        </section>
    </main>;
}
