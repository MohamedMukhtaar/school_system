import type { RemoteStore } from "./RemoteStore";

/** Every RemoteStore ever created (each one registers itself in its constructor). */
export const stores: RemoteStore<any>[] = [];

/** Reload every store (after switching branch). */
export const reloadAll = () => Promise.all(stores.map(store => store.state === "idle" ? Promise.resolve([]) : store.load(true)));
