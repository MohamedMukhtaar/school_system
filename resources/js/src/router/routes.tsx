import React from "react";
import { Navigate } from "react-router-dom";
import Home from "../pages/Home";
import Login from "../pages/Login";
import NotFound from "../pages/NotFound";
import Unauthorized from "../pages/Unauthorized";
import Users from "../pages/Users";
import Roles from "../pages/Roles";
import SchoolFeature from "../pages/SchoolFeature";
import Settings from "../pages/Settings";
import SystemPage from "../pages/SystemPage";
import AcademicOperations from "../pages/AcademicOperations";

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
    "/students", "/students/parents", "/students/addresses", "/students/shifts", "/students/classes",
    "/teachers", "/staff", "/departments", "/payroll",
    "/academics", "/academics/levels", "/academics/classes", "/academics/subjects", "/academics/subject-classes", "/academics/class-timetable", "/academics/teacher-timetable",
    "/attendance/students", "/attendance/staff", "/attendance/leaves",
    "/exams", "/exams/registrations", "/exams/schedules", "/exams/results", "/exams/grades",
    "/expenses", "/expenses/charges", "/expenses/payments",
    "/finance/fees", "/finance/structure",
    "/reports/students", "/reports/attendance", "/reports/exams", "/reports/finance", "/reports/staff",
    "/library/books", "/library/issues", "/library/members",
    "/transport/vehicles", "/transport/routes", "/transport/drivers",
    "/communication/announcements", "/communication/events", "/communication/messages",
];

const schoolFeatureRoutes: RouteConfig[] = schoolFeaturePaths.map(path => ({
    path,
    element: path.includes("timetable") || ["/attendance/students","/attendance/staff","/exams","/exams/schedules","/exams/results","/exams/grades"].includes(path) ? <AcademicOperations /> : <SchoolFeature />,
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
