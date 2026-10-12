import type { RemoteStore } from "./RemoteStore";

/** Every RemoteStore ever created (each one registers itself in its constructor). */
export const stores: RemoteStore<any>[] = [];

/** Reload every store (after switching branch). */
export const reloadAll = () => Promise.all(stores.map(store => store.state === "idle" ? Promise.resolve([]) : store.load(true)));

/** Remove data belonging to the previous login before loading the next user's scope. */
export const resetAll = () => stores.forEach(store => store.reset());
