import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IRootState } from "../../store";
import axiosInstance from "../../utils/axios";
import { updateUser } from "../../store/authSlice";
import { LANGUAGES } from "./languages";

type Preferences = { theme?: string; language?: string };

/** Theme and language of the signed-in user. They are saved on the user's account (users.preferences),
    so they follow the user to any computer. */
export function usePreferences() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const preferences = ((user as { preferences?: Preferences } | null)?.preferences) || {};
    const language = LANGUAGES.find(l => l.code === preferences.language) || LANGUAGES[0];
    const theme = preferences.theme || "light";
    const dispatch = useDispatch();
    const savePreference = (patch: Preferences) => {
        if (!user) return;
        dispatch(updateUser({ ...user, preferences: { ...preferences, ...patch } } as typeof user));
        void axiosInstance.put("/auth/preferences", patch).catch(() => undefined);
    };
    const setLanguage = (item: { code: string }) => savePreference({ language: item.code });
    const cycleTheme = () => savePreference({ theme: theme === "system" ? "light" : theme === "light" ? "dark" : "system" });
    return { user, language, theme, setLanguage, cycleTheme };
}

/** Applies the theme to the page (<html data-theme>). */
export function useApplyTheme(theme: string) {
    useEffect(() => {
        const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        document.documentElement.dataset.theme = theme === "system" ? (systemDark ? "dark" : "light") : theme;
        localStorage.setItem("school-theme", theme);
    }, [theme]);
}
