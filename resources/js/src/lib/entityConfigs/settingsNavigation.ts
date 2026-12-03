import type { IconName } from "../../components/Icon";

export type SettingsNavigationItem = { id: string; label: string; icon: IconName };

/** Shared by Settings and the sidebar ordering editor. */
export const SETTINGS_NAVIGATION: SettingsNavigationItem[] = [
    { id: "organization", label: "Organization", icon: "building" },
    { id: "sidebar-order", label: "Sidebar Menu Ordering", icon: "menu" },
    { id: "branches", label: "Branches", icon: "school" },
    { id: "features", label: "School Features", icon: "settings" },
    { id: "roles", label: "Roles & Permissions", icon: "shield" },
    { id: "payment", label: "Payment Configurations", icon: "wallet" },
    { id: "grading", label: "Grading System", icon: "award" },
    { id: "status", label: "Status", icon: "lock" },
    { id: "graduation", label: "Graduation", icon: "school" },
    { id: "numbering", label: "Numbering & References", icon: "logs" },
    { id: "database", label: "Database Updates", icon: "refresh" },
];
