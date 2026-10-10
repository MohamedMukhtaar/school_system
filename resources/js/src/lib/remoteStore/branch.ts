/** The branch the screens work in (sent as X-Branch-Id by utils/axios). */
export const currentBranchId = () => {
    try { return localStorage.getItem("school-current-branch") || ""; } catch { return ""; }
};

export const setCurrentBranchId = (id: string) => {
    try { localStorage.setItem("school-current-branch", id); } catch { /* ignore */ }
};
