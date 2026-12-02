export type LangCode = "en" | "ar" | "so";

export const normalizeLang = (code?: string | null): LangCode =>
    code === "ar" || code === "so" ? code : "en";

export const isRtlLang = (code: LangCode): boolean => code === "ar";
