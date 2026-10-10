import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import axiosInstance from "../../utils/axios";
import { storageUtil } from "../../utils/storage";
import { apiError } from "./errors";

/* ------------------------------------------------------------ branch settings */

type SettingsMap = Record<string, any>;
let settings: SettingsMap = {};
let settingsState: "idle" | "loading" | "ready" = "idle";
const settingListeners = new Set<() => void>();

export const loadSettings = (force = false) => {
    if (!storageUtil.getToken()) return;
    if (settingsState === "loading" || (settingsState === "ready" && !force)) return;
    settingsState = "loading";
    axiosInstance.get("/school/settings").then(response => {
        settings = response.data?.data && !Array.isArray(response.data.data) ? response.data.data : {};
        settingsState = "ready";
        settingListeners.forEach(listener => listener());
    }).catch(() => { settingsState = "idle"; });
};

/** Value of one branch setting (falls back to the default until it is saved). */
export function useSetting<T>(key: string, fallback: T): [T, (value: T) => Promise<boolean>] {
    const value = useSyncExternalStore(
        listener => {
            settingListeners.add(listener);
            loadSettings();
            return () => { settingListeners.delete(listener); };
        },
        () => settings[key],
    );
    const save = (next: T) => saveSetting(key, next);
    return [(value ?? fallback) as T, save];
}

/** Called whenever the settings change (after loading or saving). */
export const onSettings = (listener: () => void) => {
    settingListeners.add(listener);
    return () => { settingListeners.delete(listener); };
};

export const readSetting = <T,>(key: string, fallback: T): T => (settings[key] ?? fallback) as T;

export async function saveSetting(key: string, value: unknown): Promise<boolean> {
    try {
        const response = await axiosInstance.put(`/school/settings/${key}`, { value });
        settings = { ...settings, [key]: response.data?.data ?? value };
        settingListeners.forEach(listener => listener());
        return true;
    } catch (error) {
        toast.error(apiError(error));
        return false;
    }
}
