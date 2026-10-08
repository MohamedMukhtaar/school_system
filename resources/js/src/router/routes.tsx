import React, { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";
import { ENTITIES } from "../lib/entities";

const Home = lazy(() => import("../pages/Home"));
const Login = lazy(() => import("../pages/Login"));
const LockScreen = lazy(() => import("../pages/LockScreen"));
const NotFound = lazy(() => import("../pages/NotFound"));
const Unauthorized = lazy(() => import("../pages/Unauthorized"));
const Users = lazy(() => import("../pages/Users"));
const Roles = lazy(() => import("../pages/Roles"));
const Settings = lazy(() => import("../pages/Settings"));
const SystemPage = lazy(() => import("../pages/SystemPage"));
const EntityPage = lazy(() => import("../pages/EntityPage"));
const Attendance = lazy(() => import("../pages/Attendance"));
const Timetable = lazy(() => import("../pages/Timetable"));
const Results = lazy(() => import("../pages/Results"));
const Reports = lazy(() => import("../pages/Reports"));
const PricingEngine = lazy(() => import("../pages/PricingEngine"));
const StudentCharges = lazy(() => import("../pages/StudentCharges"));

const page = (element: React.ReactNode) => <Suspense fallback={<div className="page-loading">Loading…</div>}>{element}</Suspense>;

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
        element: page(<Login />),
        layout: "blank",
        isPublic: true,
    },
    {
        path: "/auth/lock-screen",
        element: page(<LockScreen />),
        layout: "blank",
        isPublic: true,
    },
];

const schoolFeatureRoutes: RouteConfig[] = [
    // record-based modules (students, parents, classes, subjects, expenses, library, …)
    ...ENTITIES.filter(entity => !["feeStructure", "departments"].includes(entity.key)).map(entity => ({ path: entity.path, element: page(<EntityPage />), layout: "default" as const })),
    { path: "/academics/class-timetable", element: page(<Timetable />), layout: "default" },
    { path: "/academics/teacher-timetable", element: page(<Timetable />), layout: "default" },
    { path: "/attendance/students", element: page(<Attendance />), layout: "default" },
    { path: "/attendance/staff", element: page(<Attendance />), layout: "default" },
    { path: "/exams/attendance", element: page(<Attendance />), layout: "default" },
    { path: "/exams/results", element: page(<Results />), layout: "default" },
    // Class Bases opens on its first tab; grades now live in Settings
    { path: "/class-bases", element: <Navigate to="/class-bases/student-classes" replace />, layout: "default" },
    { path: "/exams/grades", element: <Navigate to="/settings?section=grading" replace />, layout: "default" },
    { path: "/finance/charges", element: page(<StudentCharges />), layout: "default" },
    // fees are now managed in the Pricing Engine
    { path: "/finance/structure", element: <Navigate to="/pricing-engine?tab=fees" replace />, layout: "default" },
    { path: "/reports", element: page(<Reports />), layout: "default" },
    { path: "/reports/:slug", element: page(<Reports />), layout: "default" },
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
        element: page(<Home />),
        layout: "default",
        permissions: ["view dashboard"],
    },
    {
        path: "/users",
        element: page(<Users />),
        layout: "default",
        permissions: ["view users"],
    },
    {
        path: "/roles",
        element: page(<Roles />),
        layout: "default",
        permissions: ["view roles"],
    },
    {
        path: "/settings",
        element: page(<Settings />),
        layout: "default",
        permissions: ["manage settings"],
    },
    { path: "/pricing-engine", element: page(<PricingEngine />), layout: "default", permissions: ["view pricing"] },
    { path: "/logs", element: page(<SystemPage />), layout: "default", permissions: ["view logs"] },
    { path: "/trash", element: page(<SystemPage />), layout: "default", permissions: ["view trash items"] },
    ...schoolFeatureRoutes,
    {
        path: "/unauthorized",
        element: page(<Unauthorized />),
        layout: "default",
    },
    {
        path: "*",
        element: page(<NotFound />),
        layout: "default",
    },
];

export const routes: RouteConfig[] = [...publicRoutes, ...protectedRoutes];
