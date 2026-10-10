import { toast } from "sonner";

/** Message from an API error (422 rule violations, 403 permissions …). */
export const apiError = (error: unknown): string => {
    const e = error as { message?: string; errors?: Record<string, string[]> };
    const first = e?.errors && Object.values(e.errors)[0]?.[0];
    return first || e?.message || "The server could not save this change.";
};

/** Runs a server write and shows its error as a toast. Returns true when it worked. */
/** Waits for a collection change (database) or returns at once (browser data); shows the error, if any. */
export async function settle(result: unknown, success?: string): Promise<boolean> {
    try {
        await result;
        if (success) toast.success(success);
        return true;
    } catch (error) {
        toast.error(apiError(error));
        return false;
    }
}

export async function attempt(work: () => Promise<unknown>, success?: string): Promise<boolean> {
    try {
        await work();
        if (success) toast.success(success);
        return true;
    } catch (error) {
        toast.error(apiError(error));
        return false;
    }
}
