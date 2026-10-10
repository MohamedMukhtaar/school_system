/* Collection store core. All module-level state of the school data layer (cache, listeners, version,
   remote stores, signed-in actor) lives here, in ONE module. */
import { useSyncExternalStore } from "react";
import type { RemoteStore } from "../remoteStore/RemoteStore";
import type { CollectionApi, CollectionKey, Collections, Row } from "./types";

export const STORAGE_PREFIX = "school-demo:v2:";
/** Every collection now comes from the database (lib/remoteCollections.ts); until it arrives a collection is empty. */
const seeds = new Proxy({} as { [K in CollectionKey]: () => Collections[K] }, { get: () => () => [] });

const cache: Partial<Collections> = {};
const listeners = new Set<() => void>();
let version = 0;

/** Current store version (changes whenever any collection changes). */
export const getVersion = () => version;

/* Collections that now live in the database (see lib/remoteCollections.ts): reads come from the server
   copy in memory and every change is sent to the API. */
const remotes: Partial<Record<CollectionKey, RemoteStore<any>>> = {};
export const registerRemote = (key: CollectionKey, store: RemoteStore<any>) => {
    remotes[key] = store;
    // the database is the only copy now: drop the old browser copy (demo data) of this table
    delete cache[key];
    try { localStorage.removeItem(STORAGE_PREFIX + key); } catch { /* storage blocked */ }
    store.onChange = () => { version++; listeners.forEach(listener => listener()); };
};
export const isRemote = (key: CollectionKey) => !!remotes[key];
/** Reloads a database collection (e.g. after the server changed related rows). */
export const reloadCollection = (key: CollectionKey) => remotes[key]?.load(true);
/** Lets screens that compute from several stores (reports, ledger) re-render when server data arrives. */
export const touchData = () => { version++; listeners.forEach(listener => listener()); };

/** Current rows of one collection. */
export function readCollection<K extends CollectionKey>(key: K): Collections[K] {
    const remote = remotes[key];
    if (remote) return remote.peek() as Collections[K];
    if (cache[key]) return cache[key] as Collections[K];
    cache[key] = seeds[key]();
    return cache[key] as Collections[K];
}
const read = readCollection;

function write<K extends CollectionKey>(key: K, value: Collections[K]) {
    cache[key] = value;
    version++;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};

/** Read-only view over every collection (lazily seeded). */
export const db: Collections = new Proxy({} as Collections, { get: (_, key) => read(key as CollectionKey) });

/** Re-renders on any store change; use the returned version as a memo dependency. */
export const useDb = () => ({ db, version: useSyncExternalStore(subscribe, () => version) });

/** The signed-in user, recorded on every record they add or change (shown in the "Who" column). */
let actor = "";
export const setActor = (name: string) => { actor = name; };
export const SYSTEM_ACTOR = "System";
const stamp = <T,>(item: T): T => actor ? { ...item, updatedBy: actor } : item;

type ReplaceableStore = RemoteStore<any> & { replaceAllRows?: (rows: Row[]) => Promise<void> };

export function collectionApi<K extends CollectionKey>(key: K): CollectionApi<Collections[K][number]> {
    type T = Collections[K][number];
    const remote = remotes[key] as RemoteStore<any> | undefined;
    if (remote) {
        const exists = (item: T) => remote.rows.some((r: Row) => r.id === item.id);
        return {
            remote: true,
            add: item => remote.create(item) as Promise<T>,
            update: item => remote.update(item) as Promise<T>,
            remove: id => remote.remove(id),
            removeMany: async (ids, reason) => { for (const id of ids) await remote.remove(id, reason); },
            upsertMany: items => remote.upsertMany(items, item => !exists(item)),
            replaceAll: async items => {
                const replace = (remote as ReplaceableStore).replaceAllRows;
                if (!replace) throw new Error("Not supported");
                await replace(items);
            },
        };
    }
    const current = () => read(key) as T[];
    const save = (items: T[]) => write(key, items as Collections[K]);
    return {
        add: item => save([stamp(item), ...current()]),
        update: item => save(current().map(row => row.id === item.id ? stamp(item) : row)),
        remove: id => save(current().filter(row => row.id !== id)),
        removeMany: ids => { const set = new Set(ids); save(current().filter(row => !set.has(row.id))); },
        upsertMany: items => {
            const map = new Map(current().map(row => [row.id, row]));
            let created = 0, updated = 0;
            items.forEach(item => { if (map.has(item.id)) updated++; else created++; map.set(item.id, stamp(item)); });
            save(Array.from(map.values()));
            return { created, updated };
        },
        replaceAll: items => save(items),
    };
}

export function useCollection<K extends CollectionKey>(key: K): [Collections[K], CollectionApi<Collections[K][number]>] {
    const data = useSyncExternalStore(subscribe, () => read(key));
    return [data, collectionApi(key)];
}

/** Active subject names from the Subjects module. */
export const useSubjects = () => {
    const [subjects] = useCollection("subjects");
    return subjects.filter(s => s.status !== "Inactive").map(s => String(s.name));
};
