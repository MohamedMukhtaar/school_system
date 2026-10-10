import { FormEvent, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLogin } from "../hooks/useAuth";
import Icon from "../components/Icon";

const REMEMBERED_EMAIL = "remembered_email";

const Login = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const login = useLogin();
    // "Keep me signed in" remembers the email on this device and keeps the session for 30 days
    const [email, setEmail] = useState(() => localStorage.getItem(REMEMBERED_EMAIL) || "");
    const [remember, setRemember] = useState(() => !!localStorage.getItem(REMEMBERED_EMAIL));
    const [password, setPassword] = useState("");
    const [accountType, setAccountType] = useState<"admin" | "employee">("admin");
    const [showPassword, setShowPassword] = useState(false);
    const [languageOpen, setLanguageOpen] = useState(false);
    const [language, setLanguage] = useState({ code: "EN-US", flag: "us", label: "English" });

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const redirect = searchParams.get("redirect") || "/dashboard";
        await login.mutateAsync({
            email,
            password,
            rememberMe: remember,
            accountType,
        });
        if (remember) localStorage.setItem(REMEMBERED_EMAIL, email); else localStorage.removeItem(REMEMBERED_EMAIL);
        navigate(decodeURIComponent(redirect), { replace: true });
    };

    return <div className="login-screen">
        <div className="login-top-controls"><div className="login-language"><button onClick={()=>setLanguageOpen(!languageOpen)}><span className={`flag-icon flag-${language.flag}`}/><b>{language.code}</b><i>⌄</i></button>{languageOpen&&<div className="login-language-menu"><button onClick={()=>{setLanguage({code:"EN-US",flag:"us",label:"English"});setLanguageOpen(false)}}><span className="flag-icon flag-us"/>English</button><button onClick={()=>{setLanguage({code:"AR",flag:"ae",label:"Arabic"});setLanguageOpen(false)}}><span className="flag-icon flag-ae"/>Arabic</button><button onClick={()=>{setLanguage({code:"SO",flag:"so",label:"Somali"});setLanguageOpen(false)}}><span className="flag-icon flag-so">★</span>Somali</button></div>}</div></div>
        <main className="login-layout"><section className="login-art"><img src="/assets/img/login.svg" alt="Secure school administration"/></section><section className="login-card"><div className="login-shield"><svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/></svg></div><h1>{accountType === "admin" ? "Admin Login" : "Employee Login"}</h1><p>Please sign in to continue to dashboard</p><div className="login-tabs"><button type="button" className={accountType==="admin"?"active":""} onClick={()=>setAccountType("admin")}><svg viewBox="0 0 24 24"><path d="M12 22s7-3.5 7-9V6l-7-3-7 3v7c0 5.5 7 9 7 9"/></svg> Admin</button><button type="button" className={accountType==="employee"?"active":""} onClick={()=>setAccountType("employee")}><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3"/><path d="M6 21v-2a6 6 0 0 1 12 0v2"/></svg> Employee</button></div><form className="login-form" onSubmit={handleSubmit}><label><span>Email</span><div><Icon name="mail" size={18}/><input type="email" value={email} onChange={event=>setEmail(event.target.value)} autoComplete="email" required placeholder="Enter your email"/></div></label><label><span>Password</span><div><Icon name="lock" size={18}/><input type={showPassword?"text":"password"} value={password} onChange={event=>setPassword(event.target.value)} autoComplete="current-password" required placeholder="Enter your password"/><button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword}><Icon name="eye" size={18}/></button></div></label><label className="remember-check"><input type="checkbox" checked={remember} onChange={event=>setRemember(event.target.checked)}/> <span>Keep me signed in</span></label>{login.error&&<p className="auth-error">{(login.error as Error).message||"Login failed."}</p>}<button className="login-submit" type="submit" disabled={login.isPending}>{login.isPending?"Signing in...":"Login"}</button></form></section></main>
    </div>;
};

export default Login;
