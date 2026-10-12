/* Server-backed data (Laravel API → database). A RemoteStore keeps one table of the current branch in memory,
   loads it from /api/v1/school/{resource}, and sends every add / change / delete to the server.
   Rows are converted to the shape the screens already use (camelCase, "Active"/"Inactive" …) by a spec.
   The implementation lives in lib/remoteStore/; this module re-exports it. */
export type { Json, RemoteRow, RemoteSpec } from "./remoteStore/types";
export { apiError, settle, attempt } from "./remoteStore/errors";
export { currentBranchId, setCurrentBranchId } from "./remoteStore/branch";
export { apiId, cap, lower, editorName } from "./remoteStore/utils";
export { RemoteStore } from "./remoteStore/RemoteStore";
export { useRemote } from "./remoteStore/hooks";
export { reloadAll, resetAll } from "./remoteStore/registry";
export { loadSettings, useSetting, onSettings, readSetting, saveSetting } from "./remoteStore/settings";
