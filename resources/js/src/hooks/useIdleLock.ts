import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { authService } from "../services/auth";
import { IRootState } from "../store";
import { lockSession } from "../store/authSlice";
import { storageUtil } from "../utils/storage";

const AUTO_LOCK_AFTER_MS = 60_000;
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"] as const;

/** Lock the active session after one minute without actual screen interaction. */
export function useIdleLock(): void {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { isAuthenticated, isLocked } = useSelector((state: IRootState) => state.auth);
    const locking = useRef(false);

    useEffect(() => {
        if (!isAuthenticated || isLocked || !storageUtil.getToken()) return;

        let timer: ReturnType<typeof window.setTimeout> | undefined;
        let disposed = false;

        const lock = async () => {
            if (disposed || locking.current) return;
            locking.current = true;

            try {
                await authService.lock();
                if (!disposed) {
                    dispatch(lockSession());
                    navigate("/auth/lock-screen", { replace: true });
                }
            } catch {
                // A temporary network failure must not silently turn into an
                // unlimited session. Try locking again after the same idle span.
                locking.current = false;
                if (!disposed) arm();
            }
        };

        const arm = () => {
            if (timer) window.clearTimeout(timer);
            timer = window.setTimeout(() => void lock(), AUTO_LOCK_AFTER_MS);
        };

        const recordActivity = () => {
            if (!locking.current) arm();
        };

        ACTIVITY_EVENTS.forEach(event => window.addEventListener(event, recordActivity, { passive: true }));
        arm();

        return () => {
            disposed = true;
            if (timer) window.clearTimeout(timer);
            ACTIVITY_EVENTS.forEach(event => window.removeEventListener(event, recordActivity));
        };
    }, [dispatch, isAuthenticated, isLocked, navigate]);
}
