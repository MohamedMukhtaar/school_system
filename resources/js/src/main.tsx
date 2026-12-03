import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import { Toaster } from "sonner";

import "./styles/app.css";
import "./styles/dreampos.css";
import "./styles/sidebar-collapse.css";
import "./styles/sidebar-ordering.css";
import "./styles/form-clean.css";
import "./styles/header-controls.css";
import "./styles/login-reference.css";
import "./styles/direct-controls.css";
import "./styles/settings.css";
import "./styles/roles-settings.css";
import "./styles/record-details.css";
import "./styles/payment-settings.css";
import "./styles/school-dashboard.css";
import "./styles/academic-operations.css";
import "./styles/timetable-compact.css";
import "./styles/audit-references.css";
import "./styles/school-enhancements.css";
import "./styles/dreampos-theme.css";
import "./styles/reference-interactions.css";
import "./styles/dark-system.css";
import "./styles/organization-brand-colors.css";
import "./styles/dark-fixes.css";
import "./styles/teacher-portal.css";
import "./styles/password-modal.css";
import "./styles/settings-reference.css";
import "./styles/clean-readable.css";
import "./styles/school-workflows.css";
import "./styles/date-picker.css";
import "./styles/card-system.css";
import "./styles/auth-theme.css";
import "./styles/rtl.css";

import { RouterProvider } from "react-router-dom";
import router from "./router/index";

import { Provider } from "react-redux";
import store from "./store/index";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { OrganizationProvider } from "./contexts/OrganizationContext";

import { setReduxStoreGetter } from "./utils/axios";
// tables saved in the database (must load before the screens read them)
import "./lib/remoteCollections";

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            refetchOnWindowFocus: false,
            retry: 1,
        },
    },
});

setReduxStoreGetter(() => store.getState());

const root = ReactDOM.createRoot(document.getElementById("app")!);
root.render(
    <React.StrictMode>
        <Suspense fallback={<div className="app-loading">Loading...</div>}>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <OrganizationProvider>
                        <RouterProvider router={router} />
                        <Toaster richColors position="top-right" />
                    </OrganizationProvider>
                </QueryClientProvider>
            </Provider>
        </Suspense>
    </React.StrictMode>
);
