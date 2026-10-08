/* Server-backed data (Laravel API → database). A RemoteStore keeps one table of the current branch in memory,
   loads it from /api/v1/school/{resource}, and sends every add / change / delete to the server.
   Rows are converted to the shape the screens already use (camelCase, "Active"/"Inactive" …) by a spec. */
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import axiosInstance from "../utils/axios";
import { storageUtil } from "../utils/storage";

export type Json = Record<string, any>;
export type RemoteRow = { id: string; apiId?: number; [key: string]: any };

export type RemoteSpec<T extends RemoteRow> = {
    /** API resource name, e.g. "academic-years". */
    resource: string;
    /** Extra list query, e.g. "status=active". */
    query?: string;
    toUi: (row: Json) => T;
    /** creating = a new record (the server then gives it its reference number). */
    toApi: (row: Partial<T>, creating: boolean) => Json;
    /** Stores this one refers to (loaded first, so ids can be translated both ways). */
    deps?: () => RemoteStore<any>[];
    /** Save many rows with one request (POST /bulk); matching rows are updated by their natural key. */
    bulk?: boolean;
    /** Custom create (e.g. a student payment is spread over the open charges by the server). */
    create?: (row: Partial<T>) => Promise<Json | Json[]>;
    /** Rows hidden from the screen (e.g. reversed transfers). */
    visible?: (row: T) => boolean;
};

/** Message from an API error (422 rule violations, 403 permissions …). */
export const apiError = (error: unknown): string => {
    const e = error as { message?: string; errors?: Record<string, string[]> };
    const first = e?.errors && Object.values(e.errors)[0]?.[0];
    return first || e?.message || "The server could not save this change.";
};

/** The branch the screens work in (sent as X-Branch-Id by utils/axios). */
export const currentBranchId = () => { try { return localStorage.getItem("school-current-branch") || ""; } catch { return ""; } };
export const setCurrentBranchId = (id: string) => { try { localStorage.setItem("school-current-branch", id); } catch { /* ignore */ } };

export const apiId = (row: RemoteRow) => row.apiId ?? Number(row.id);
const title = (value: unknown) => { const text = String(value ?? ""); return text ? text[0].toUpperCase() + text.slice(1) : ""; };
export const cap = title;
export const lower = (value: unknown) => String(value ?? "").toLowerCase();
export const editorName = (row: Json) => row.editor?.name || row.created_by_user?.name || "";

const stores: RemoteStore<any>[] = [];

export class RemoteStore<T extends RemoteRow> {
    rows: T[] = [];
    state: "idle" | "loading" | "ready" | "error" = "idle";
    private listeners = new Set<() => void>();
    private pending: Promise<T[]> | null = null;
    private failedAt = 0;
    private index = new Map<number, T>();
    /** Extra subscribers (e.g. the schoolData collection bridge). */
    onChange?: () => void;

    constructor(readonly spec: RemoteSpec<T>) {
        stores.push(this);
    }

    private get url() { return `/school/${this.spec.resource}`; }

    private set(rows: T[]) {
        this.rows = this.spec.visible ? rows.filter(this.spec.visible) : rows;
        this.index = new Map(this.rows.map(r => [apiId(r), r]));
        this.listeners.forEach(listener => listener());
        this.onChange?.();
    }

    /** Loads the rows once (call again with force to refresh). */
    load(force = false): Promise<T[]> {
        if (this.pending) return this.pending;
        if (this.state === "ready" && !force) return Promise.resolve(this.rows);
        this.state = "loading";
        this.pending = this.ready().then(() => axiosInstance.get(`${this.url}?all=1${this.spec.query ? `&${this.spec.query}` : ""}`)
            ).then(response => {
                const list = (response.data?.data || []) as Json[];
                this.state = "ready";
                this.set(list.map(this.spec.toUi));
                return this.rows;
            })
            .catch(error => {
                this.state = "error";
                this.failedAt = Date.now();
                // the login screen and pages without permission simply stay empty
                if ((error as { status?: number })?.status !== 403) console.warn(`Could not load ${this.spec.resource}:`, apiError(error));
                return this.rows;
            })
            .finally(() => { this.pending = null; });
        return this.pending;
    }

    /**
     * Loads many stores with ONE request (POST /school/batch) instead of one request per table.
     * Rows are converted in dependency order, so a store's lookups (byApi) already have their rows.
     */
    static loadMany(list: RemoteStore<any>[]): Promise<void> {
        const todo = list.filter(store => store.state === "idle" || store.state === "error");
        if (!todo.length) return Promise.all(list.map(store => store.pending)).then(() => undefined);
        // stores this batch refers to but does not contain are loaded first (normally they are in the batch)
        const inBatch = new Set(todo);
        const outside = [...new Set(todo.flatMap(store => store.spec.deps?.() || []))].filter(dep => !inBatch.has(dep));
        let finish!: () => void;
        const done = new Promise<void>(resolve => { finish = resolve; });
        todo.forEach(store => {
            store.state = "loading";
            store.pending = done.then(() => store.rows).finally(() => { store.pending = null; });
        });
        Promise.all(outside.map(dep => dep.load()))
            .then(() => axiosInstance.post("/school/batch", { requests: todo.map(store => ({ resource: store.spec.resource, query: store.spec.query || "" })) }))
            .then(response => {
                const data = (response.data?.data || {}) as Record<string, Json[] | null>;
                const placed = new Set<RemoteStore<any>>();
                const place = (store: RemoteStore<any>) => {
                    if (placed.has(store)) return;
                    placed.add(store);
                    (store.spec.deps?.() || []).forEach(dep => { if (inBatch.has(dep)) place(dep); });
                    const list = data[store.spec.resource];
                    store.state = "ready";   // no permission (null) = an empty list, not asked again
                    store.set((list || []).map(store.spec.toUi));
                };
                todo.forEach(place);
            })
            .catch(error => {
                console.warn("Could not load the school data:", apiError(error));
                todo.forEach(store => { store.state = "error"; store.failedAt = Date.now(); });
            })
            .finally(finish);
        return done;
    }

    /** Starts loading on first use and returns what is in memory now. */
    peek(): T[] {
        const retry = this.state === "error" && Date.now() - this.failedAt > 5000;
        if ((this.state === "idle" || retry) && storageUtil.getToken()) void this.load(retry);
        return this.rows;
    }

    /** Row of this store by its database id. */
    byApi(id: unknown): T | undefined { return id === null || id === undefined || id === "" ? undefined : this.index.get(Number(id)); }

    /** Loads the stores this one refers to. */
    ready(): Promise<unknown> { return Promise.all((this.spec.deps?.() || []).map(store => store.load())); }

    private merge(saved: T[]) {
        const ids = new Set(saved.map(r => r.id));
        this.set([...saved, ...this.rows.filter(r => !ids.has(r.id))]);
    }

    async create(row: Partial<T>): Promise<T> {
        await this.ready();
        if (this.spec.create) {
            const result = await this.spec.create(row);
            const saved = (Array.isArray(result) ? result : [result]).map(this.spec.toUi);
            this.merge(saved);
            return saved[0];
        }
        const response = await axiosInstance.post(this.url, this.spec.toApi(row, true));
        const saved = this.spec.toUi(response.data.data);
        this.merge([saved]);
        return saved;
    }

    /** POST /bulk: rows with an apiId are updated, the others are matched by their natural key or created. */
    async saveMany(items: Partial<T>[], replace = false): Promise<T[]> {
        await this.ready();
        const rows = items.map(item => {
            const current = item.id ? this.rows.find(r => r.id === item.id) : undefined;
            const id = item.apiId ?? (current ? apiId(current) : undefined);
            return { ...this.spec.toApi({ ...current, ...item }, !id), ...(id ? { id } : {}) };
        });
        const response = await axiosInstance.post(`${this.url}/bulk`, { rows, replace });
        const saved = ((response.data?.data || []) as Json[]).map(this.spec.toUi);
        if (replace) this.set(saved); else this.merge(saved);
        return saved;
    }

    async update(row: Partial<T> & { id: string }): Promise<T> {
        await this.ready();
        const current = this.rows.find(r => r.id === row.id);
        const id = row.apiId ?? current?.apiId ?? Number(row.id);
        const response = await axiosInstance.patch(`${this.url}/${id}`, this.spec.toApi({ ...current, ...row }, false));
        const saved = this.spec.toUi(response.data.data);
        this.set(this.rows.map(r => r.id === row.id ? saved : r).filter(r => !this.spec.visible || this.spec.visible(r)));
        return saved;
    }

    async remove(id: string, reason = ""): Promise<void> {
        const current = this.rows.find(r => r.id === id);
        await axiosInstance.delete(`${this.url}/${current ? apiId(current) : id}`, { data: { reason } });
        this.set(this.rows.filter(r => r.id !== id));
    }

    /** Saves many rows one after the other; stops at the first error. */
    async upsertMany(items: T[], isNew: (row: T) => boolean): Promise<{ created: number; updated: number }> {
        let created = 0, updated = 0;
        if (this.spec.bulk && items.length) {
            const before = new Set(this.rows.map(r => r.id));
            const saved = await this.saveMany(items);
            saved.forEach(r => { if (before.has(r.id)) updated++; else created++; });
            return { created, updated };
        }
        for (const item of items) {
            if (isNew(item)) { await this.create(item); created++; } else { await this.update(item); updated++; }
        }
        return { created, updated };
    }

    /** Replace the rows in memory (after a bulk server call). */
    replace(rows: Json[]) { this.state = "ready"; this.set(rows.map(this.spec.toUi)); }

    subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
    getSnapshot = () => this.peek();
}

/** React hook: rows of a store (loads them on first render). */
export function useRemote<T extends RemoteRow>(store: RemoteStore<T>): T[] {
    return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

/** Reload every store (after switching branch). */
export const reloadAll = () => Promise.all(stores.map(store => store.state === "idle" ? Promise.resolve([]) : store.load(true)));

/** Runs a server write and shows its error as a toast. Returns true when it worked. */
/** Waits for a collection change (database) or returns at once (browser data); shows the error, if any. */
export async function settle(result: unknown, success?: string): Promise<boolean> {
    try { await result; if (success) toast.success(success); return true; }
    catch (error) { toast.error(apiError(error)); return false; }
}

export async function attempt(work: () => Promise<unknown>, success?: string): Promise<boolean> {
    try { await work(); if (success) toast.success(success); return true; }
    catch (error) { toast.error(apiError(error)); return false; }
}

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
        listener => { settingListeners.add(listener); loadSettings(); return () => { settingListeners.delete(listener); }; },
        () => settings[key],
    );
    const save = (next: T) => saveSetting(key, next);
    return [(value ?? fallback) as T, save];
}

/** Called whenever the settings change (after loading or saving). */
export const onSettings = (listener: () => void) => { settingListeners.add(listener); return () => { settingListeners.delete(listener); }; };

export const readSetting = <T,>(key: string, fallback: T): T => (settings[key] ?? fallback) as T;

export async function saveSetting(key: string, value: unknown): Promise<boolean> {
    try {
        const response = await axiosInstance.put(`/school/settings/${key}`, { value });
        settings = { ...settings, [key]: response.data?.data ?? value };
        settingListeners.forEach(listener => listener());
        return true;
    } catch (error) { toast.error(apiError(error)); return false; }
}
