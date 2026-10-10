import { useState } from "react";
import { Language, LANGUAGES } from "./languages";

type Props = { language: Language; setLanguage: (item: { code: string }) => void };

export default function LanguageMenu({ language, setLanguage }: Props) {
    const [languageOpen, setLanguageOpen] = useState(false);
    return <div className="header-dropdown">
        <button className="nav-language-trigger" onClick={() => setLanguageOpen(!languageOpen)} aria-label={`Language: ${language.label}`}>
            <span className={`flag-icon flag-${language.flag}`}/>
        </button>
        {languageOpen && <div className="control-menu navbar-language-menu">
            {LANGUAGES.map(item => <button key={item.code} className={language.code === item.code ? "active" : ""} onClick={() => { setLanguage(item); setLanguageOpen(false); }}>
                <span className={`flag-icon flag-${item.flag}`}>{item.flag === "so" ? "★" : ""}</span>
                {item.label}
            </button>)}
        </div>}
    </div>;
}
