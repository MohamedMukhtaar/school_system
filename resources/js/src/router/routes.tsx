import React from "react";
import { Navigate } from "react-router-dom";
import Home from "../pages/Home";
import Login from "../pages/Login";
import NotFound from "../pages/NotFound";
import Unauthorized from "../pages/Unauthorized";
import Users from "../pages/Users";
import Roles from "../pages/Roles";
import SchoolFeature from "../pages/SchoolFeature";

export type RouteConfig = {
    path: string;
    element: React.ReactNode;
    layout: "default" | "blank";
    isPublic?: boolean;
    permissions?: string[];
};

const RedirectToDashboard = () => <Navigate to="/dashboard" replace />;

export const publicRoutes: RouteConfig[] = [
    {
        path: "/auth/login",
        element: <Login />,
        layout: "blank",
        isPublic: true,
    },
];

const schoolFeaturePaths = [
    "/students", "/students/admissions", "/students/guardians", "/students/promotions",
    "/teachers", "/staff", "/departments", "/payroll",
    "/academics/classes", "/academics/subjects", "/academics/routine", "/academics/sessions",
    "/attendance/students", "/attendance/staff", "/attendance/leaves",
    "/exams/schedule", "/exams/marks", "/exams/reports",
    "/finance/fees", "/finance/structure", "/finance/expenses",
    "/reports/students", "/reports/attendance", "/reports/exams", "/reports/finance", "/reports/staff",
    "/library/books", "/library/issues", "/library/members",
    "/transport/vehicles", "/transport/routes", "/transport/drivers",
    "/communication/announcements", "/communication/events", "/communication/messages",
];

const schoolFeatureRoutes: RouteConfig[] = schoolFeaturePaths.map(path => ({
    path,
    element: <SchoolFeature />,
    layout: "default",
}));

export const protectedRoutes: RouteConfig[] = [
    {
        path: "/",
        element: <RedirectToDashboard />,
        layout: "default",
        permissions: ["view dashboard"],
    },
    {
        path: "/dashboard",
        element: <Home />,
        layout: "default",
        permissions: ["view dashboard"],
    },
    {
        path: "/users",
        element: <Users />,
        layout: "default",
        permissions: ["view users"],
    },
    {
        path: "/roles",
        element: <Roles />,
        layout: "default",
        permissions: ["view roles"],
    },
    ...schoolFeatureRoutes,
    {
        path: "/unauthorized",
        element: <Unauthorized />,
        layout: "default",
    },
    {
        path: "*",
        element: <NotFound />,
        layout: "default",
    },
];

export const routes: RouteConfig[] = [...publicRoutes, ...protectedRoutes];
