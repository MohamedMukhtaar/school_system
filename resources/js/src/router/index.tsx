import React, { Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";
import AppShell from "../components/AppShell";
import PrivateRoute from "../components/PrivateRoute";
import { routes } from "./routes";

const Loading = () => <div className="app-loading">Loading...</div>;

const finalRoutes = routes.map((route) => {
    const LayoutWrapper = ({ children }: { children: React.ReactNode }) => {
        if (route.layout === "blank") {
            return <>{children}</>;
        }

        return <AppShell>{children}</AppShell>;
    };

    const element = (
        <Suspense fallback={<Loading />}>{route.element}</Suspense>
    );

    const routeElement = route.isPublic ? (
        <LayoutWrapper>{element}</LayoutWrapper>
    ) : (
        <PrivateRoute permissions={route.permissions}>
            <LayoutWrapper>{element}</LayoutWrapper>
        </PrivateRoute>
    );

    return {
        path: route.path,
        element: routeElement,
    };
});

const router = createBrowserRouter(finalRoutes);

export default router;
