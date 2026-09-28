import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useLocation } from "react-router-dom";
import { IRootState } from "../store";
import { usePermission } from "../hooks/usePermission";
import { useCurrentUser, useCheckLock } from "../hooks/useAuth";
import { storageUtil } from "../utils/storage";
import { hydrateAuth } from "../store/authSlice";

interface PrivateRouteProps {
    children: React.ReactNode;
    permissions?: string[];
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({
    children,
    permissions,
}) => {
    const location = useLocation();
    const dispatch = useDispatch();
    const [isInitialized, setIsInitialized] = useState(false);
    const { isAuthenticated, isLocked } = useSelector(
        (state: IRootState) => state.auth
    );
    const { hasAllPermissions } = usePermission();

    const { isLoading: isUserLoading } = useCurrentUser(
        !!storageUtil.getToken()
    );

    const { isLoading: isLockLoading } = useCheckLock(
        !!storageUtil.getToken() && isAuthenticated
    );

    useEffect(() => {
        if (!isInitialized) {
            dispatch(hydrateAuth());
            setIsInitialized(true);
        }
    }, [dispatch, isInitialized]);

    if (!isInitialized || isUserLoading || isLockLoading) {
        return <div className="app-loading">Loading...</div>;
    }

    if (!isAuthenticated) {
        const redirectUrl = encodeURIComponent(
            location.pathname + location.search
        );
        return (
            <Navigate
                to={`/auth/login?redirect=${redirectUrl}`}
                state={{ from: location }}
                replace
            />
        );
    }

    if (isLocked) {
        return <Navigate to="/auth/lock-screen" replace />;
    }

    if (permissions && permissions.length > 0 && !hasAllPermissions(permissions)) {
        return <Navigate to="/unauthorized" replace />;
    }

    return <>{children}</>;
};

export default PrivateRoute;
