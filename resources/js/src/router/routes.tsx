import React from "react";
import { Navigate } from "react-router-dom";
import Home from "../pages/Home";
import Login from "../pages/Login";
import NotFound from "../pages/NotFound";
import Unauthorized from "../pages/Unauthorized";
import Users from "../pages/Users";
import Roles from "../pages/Roles";
import Settings from "../pages/Settings";
import SystemPage from "../pages/SystemPage";
import EntityPage from "../pages/EntityPage";
import Attendance from "../pages/Attendance";
import Grading from "../pages/Grading";
import { ENTITIES } from "../lib/entities";
import Timetable from "../pages/Timetable";
import Results from "../pages/Results";
import Reports from "../pages/Reports";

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

const schoolFeatureRoutes: RouteConfig[] = [
    // record-based modules (students, parents, classes, subjects, expenses, library, …)
    ...ENTITIES.map(entity => ({ path: entity.path, element: <EntityPage />, layout: "default" as const })),
    { path: "/academics/class-timetable", element: <Timetable />, layout: "default" },
    { path: "/academics/teacher-timetable", element: <Timetable />, layout: "default" },
    { path: "/attendance/students", element: <Attendance />, layout: "default" },
    { path: "/attendance/staff", element: <Attendance />, layout: "default" },
    { path: "/exams/results", element: <Results />, layout: "default" },
    { path: "/exams/grades", element: <Grading />, layout: "default" },
    { path: "/reports", element: <Reports />, layout: "default" },
    { path: "/reports/:slug", element: <Reports />, layout: "default" },
];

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
    {
        path: "/settings",
        element: <Settings />,
        layout: "default",
        permissions: ["manage settings"],
    },
    { path: "/logs", element: <SystemPage />, layout: "default", permissions: ["view logs"] },
    { path: "/trash", element: <SystemPage />, layout: "default", permissions: ["view trash items"] },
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
