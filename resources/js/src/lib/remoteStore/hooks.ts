import { useSyncExternalStore } from "react";
import type { RemoteStore } from "./RemoteStore";
import type { RemoteRow } from "./types";

/** React hook: rows of a store (loads them on first render). */
export function useRemote<T extends RemoteRow>(store: RemoteStore<T>): T[] {
    return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
