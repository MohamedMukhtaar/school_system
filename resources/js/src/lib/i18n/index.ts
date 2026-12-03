import { useEffect, useSyncExternalStore } from "react";
import { useSelector } from "react-redux";
import type { IRootState } from "../../store";
import { AR_DICT } from "./dictionaries/ar";
import { SO_DICT } from "./dictionaries/so";
import { isRtlLang, LangCode, normalizeLang } from "./types";

export { isRtlLang, normalizeLang };
export type { LangCode };

const STORAGE_KEY = "school-language";

const DICTS: Record<Exclude<LangCode, "en">, Record<string, string>> = {
    so: SO_DICT,
    ar: AR_DICT,
};

const LOWER_DICTS: Record<Exclude<LangCode, "en">, Map<string, string>> = {
    so: new Map(Object.entries(SO_DICT).map(([k, v]) => [k.toLowerCase(), v])),
    ar: new Map(Object.entries(AR_DICT).map(([k, v]) => [k.toLowerCase(), v])),
};

const listeners = new Set<() => void>();
let currentLang: LangCode = (() => {
    try {
        return normalizeLang(localStorage.getItem(STORAGE_KEY));
    } catch {
        return "en";
    }
})();

export const getLanguage = (): LangCode => currentLang;

export const applyLanguageDocument = (code: LangCode) => {
    const normalized = normalizeLang(code);
    if (typeof document !== "undefined") {
        document.documentElement.lang = normalized;
        document.documentElement.dir = isRtlLang(normalized) ? "rtl" : "ltr";
    }
    try {
        localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
        /* storage unavailable */
    }
    if (currentLang !== normalized) {
        currentLang = normalized;
        listeners.forEach((listener) => listener());
    }
};

// Apply initial language direction on load.
applyLanguageDocument(currentLang);

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

const substitute = (text: string, vars?: Record<string, string | number>): string => {
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (_, key) =>
        vars[key] !== undefined ? String(vars[key]) : `{${key}}`,
    );
};

const lookupPhrase = (lang: Exclude<LangCode, "en">, text: string): string | undefined =>
    DICTS[lang][text] ?? LOWER_DICTS[lang].get(text.toLowerCase());

/**
 * Translates an English UI phrase (or template) into the target language.
 * Falls back cleanly to the original English string when no translation exists.
 */
export const translateText = (
    text: string,
    lang: LangCode = currentLang,
    vars?: Record<string, string | number>,
): string => {
    if (!text) return "";
    if (lang === "en") return substitute(text, vars);

    const trimmed = text.trim();
    const direct = lookupPhrase(lang, trimmed);
    if (direct) return substitute(direct, vars);

    // Dynamic templated phrases used across generic CRUD, tables, and portals
    const matchWelcome = /^Welcome,\s+(.+)$/i.exec(trimmed);
    if (matchWelcome) {
        const name = matchWelcome[1];
        return lang === "so" ? `Ku soo dhawoow, ${name}` : `مرحباً، ${name}`;
    }

    const matchAdd = /^Add\s+(.+)$/i.exec(trimmed);
    if (matchAdd) {
        const item = translateText(matchAdd[1], lang);
        return lang === "so" ? `Ku dar ${item}` : `إضافة ${item}`;
    }

    const matchEdit = /^Edit\s+(.+)$/i.exec(trimmed);
    if (matchEdit) {
        const item = translateText(matchEdit[1], lang);
        return lang === "so" ? `Wax ka beddel ${item}` : `تعديل ${item}`;
    }

    const matchDelete = /^Delete\s+(.+)$/i.exec(trimmed);
    if (matchDelete) {
        const item = translateText(matchDelete[1], lang);
        return lang === "so" ? `Tirtir ${item}` : `حذف ${item}`;
    }

    const matchSelect = /^Select\s+(.+)$/i.exec(trimmed);
    if (matchSelect) {
        const item = translateText(matchSelect[1], lang);
        return lang === "so" ? `Dooro ${item}` : `اختر ${item}`;
    }

    const matchEnter = /^Enter\s+(.+)$/i.exec(trimmed);
    if (matchEnter) {
        const item = translateText(matchEnter[1], lang);
        return lang === "so" ? `Geli ${item}` : `أدخل ${item}`;
    }

    const matchAll = /^All\s+(.+)$/i.exec(trimmed);
    if (matchAll) {
        const item = translateText(matchAll[1], lang);
        return lang === "so" ? `Dhammaan ${item}` : `كل ${item}`;
    }

    const matchOfRecords = /^(\d+)\s+of\s+(\d+)\s+records$/i.exec(trimmed);
    if (matchOfRecords) {
        return lang === "so"
            ? `${matchOfRecords[1]} ka mid ah ${matchOfRecords[2]} diiwaan`
            : `${matchOfRecords[1]} من ${matchOfRecords[2]} سجل`;
    }

    const matchRecords = /^(\d+)\s+records?$/i.exec(trimmed);
    if (matchRecords) {
        return lang === "so" ? `${matchRecords[1]} diiwaan` : `${matchRecords[1]} سجل`;
    }

    const matchSelected = /^(\d+)\s+selected$/i.exec(trimmed);
    if (matchSelected) {
        return lang === "so" ? `${matchSelected[1]} la doortay` : `${matchSelected[1]} محدد`;
    }

    const matchRequestedPage = /^Requested page:\s*(.+)$/i.exec(trimmed);
    if (matchRequestedPage) {
        return lang === "so"
            ? `Bogga la codsaday: ${matchRequestedPage[1]}`
            : `الصفحة المطلوبة: ${matchRequestedPage[1]}`;
    }

    return substitute(text, vars);
};

export const WEEKDAYS_BY_LANG: Record<LangCode, string[]> = {
    en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    so: ["Axa", "Isn", "Tal", "Arb", "Kha", "Jim", "Sab"],
    ar: ["أحد", "إثن", "ثلا", "أرب", "خمي", "جمع", "سبت"],
};

export const MONTHS_BY_LANG: Record<LangCode, string[]> = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    so: ["Jannaayo", "Febraayo", "Maarso", "Abriil", "Maajo", "Juun", "Luulyo", "Ogosto", "Sebtembar", "Oktoobar", "Nofembar", "Disembar"],
    ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
};

/** React hook returning the active language, RTL flag, and `tr`/`t` translators. */
export function useT() {
    const storeLang = useSyncExternalStore(subscribe, getLanguage, getLanguage);
    const userPrefLang = useSelector((state: IRootState) => state.auth.user?.preferences?.language);
    const lang = normalizeLang(userPrefLang || storeLang);

    useEffect(() => {
        applyLanguageDocument(lang);
    }, [lang]);

    const tr = (text: string, vars?: Record<string, string | number>) => translateText(text, lang, vars);

    return {
        lang,
        isRtl: isRtlLang(lang),
        tr,
        t: tr,
    };
}
