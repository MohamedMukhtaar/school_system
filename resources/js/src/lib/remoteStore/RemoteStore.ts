/* A RemoteStore keeps one table of the current branch in memory, loads it from /api/v1/school/{resource},
   and sends every add / change / delete to the server. */
import axiosInstance from "../../utils/axios";
import { storageUtil } from "../../utils/storage";
import { apiError } from "./errors";
import { stores } from "./registry";
import type { Json, RemoteRow, RemoteSpec } from "./types";
import { apiId } from "./utils";

export class RemoteStore<T extends RemoteRow> {
    rows: T[] = [];
    state: "idle" | "loading" | "ready" | "error" = "idle";
    private listeners = new Set<() => void>();
    private pending: Promise<T[]> | null = null;
    private failedAt = 0;
    private revision = 0;
    private index = new Map<number, T>();
    /** Extra subscribers (e.g. the schoolData collection bridge). */
    onChange?: () => void;

    constructor(readonly spec: RemoteSpec<T>) {
        stores.push(this);
    }

    /**
     * Forget rows loaded for the previous authenticated user. Remote stores are
     * module singletons, so keeping them across logins can expose an admin's
     * cached rows in a later teacher session before the API is queried again.
     */
    reset() {
        this.revision++;
        this.state = "idle";
        this.failedAt = 0;
        this.pending = null;
        this.set([]);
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
        const revision = this.revision;
        this.pending = this.ready()
            .then(() => axiosInstance.get(`${this.url}?all=1${this.spec.query ? `&${this.spec.query}` : ""}`))
            .then(response => {
                if (revision !== this.revision) return this.rows;
                const list = (response.data?.data || []) as Json[];
                this.state = "ready";
                this.set(list.map(this.spec.toUi));
                return this.rows;
            })
            .catch(error => {
                if (revision !== this.revision) return this.rows;
                this.state = "error";
                this.failedAt = Date.now();
                // the login screen and pages without permission simply stay empty
                if ((error as { status?: number })?.status !== 403) console.warn(`Could not load ${this.spec.resource}:`, apiError(error));
                return this.rows;
            })
            .finally(() => { if (revision === this.revision) this.pending = null; });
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
        const revisions = new Map(todo.map(store => [store, store.revision]));
        const outside = [...new Set(todo.flatMap(store => store.spec.deps?.() || []))].filter(dep => !inBatch.has(dep));
        let finish!: () => void;
        const done = new Promise<void>(resolve => { finish = resolve; });
        todo.forEach(store => {
            store.state = "loading";
            const revision = revisions.get(store);
            store.pending = done.then(() => store.rows).finally(() => {
                if (revision === store.revision) store.pending = null;
            });
        });
        // one key per store: a table can be asked for twice with different filters (teachers / staff)
        const key = (store: RemoteStore<any>) => `${store.spec.resource}?${store.spec.query || ""}`;
        Promise.all(outside.map(dep => dep.load()))
            .then(() => axiosInstance.post("/school/batch", {
                requests: todo.map(store => ({ key: key(store), resource: store.spec.resource, query: store.spec.query || "" })),
            }))
            .then(response => {
                const data = (response.data?.data || {}) as Record<string, Json[] | null>;
                const errors = (response.data?.errors || {}) as Record<string, string>;
                const placed = new Set<RemoteStore<any>>();
                const place = (store: RemoteStore<any>) => {
                    if (placed.has(store)) return;
                    placed.add(store);
                    if (revisions.get(store) !== store.revision) return;
                    (store.spec.deps?.() || []).forEach(dep => { if (inBatch.has(dep)) place(dep); });
                    if (errors[key(store)]) {
                        store.state = "error";
                        console.error(`${store.spec.resource}: ${errors[key(store)]}`);
                        return;
                    }
                    const list = data[key(store)];
                    store.state = "ready";   // no permission (null) = an empty list, not asked again
                    store.set((list || []).map(store.spec.toUi));
                };
                todo.forEach(place);
            })
            .catch(error => {
                console.warn("Could not load the school data:", apiError(error));
                todo.forEach(store => {
                    if (revisions.get(store) === store.revision) {
                        store.state = "error";
                        store.failedAt = Date.now();
                    }
                });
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
    byApi(id: unknown): T | undefined {
        return id === null || id === undefined || id === "" ? undefined : this.index.get(Number(id));
    }

    /** Loads the stores this one refers to. */
    ready(): Promise<unknown> {
        return Promise.all((this.spec.deps?.() || []).map(store => store.load()));
    }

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

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    };
    getSnapshot = () => this.peek();
}
