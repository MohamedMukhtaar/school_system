import { useState } from "react";
import { useT } from "../../lib/i18n";
import { Language, LANGUAGES } from "./languages";

type Props = { language: Language; setLanguage: (item: { code: string }) => void };

export default function LanguageMenu({ language, setLanguage }: Props) {
    const [languageOpen, setLanguageOpen] = useState(false);
    const { tr } = useT();
    return <div className="header-dropdown">
        <button className="nav-language-trigger" onClick={() => setLanguageOpen(!languageOpen)} aria-label={`${tr("Language")}: ${tr(language.label)}`}>
            <span className={`flag-icon flag-${language.flag}`}/>
        </button>
        {languageOpen && <div className="control-menu navbar-language-menu">
            {LANGUAGES.map(item => <button key={item.code} className={language.code === item.code ? "active" : ""} onClick={() => { setLanguage(item); setLanguageOpen(false); }}>
                <span className={`flag-icon flag-${item.flag}`}>{item.flag === "so" ? "★" : ""}</span>
                {tr(item.label)}
            </button>)}
        </div>}
    </div>;
}
