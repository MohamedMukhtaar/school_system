import type { IconName } from "../components/Icon";

/** Access rules are declarative so navigation never becomes an authorization source. */
export interface SidebarAccess {
    /** Any one of these Spatie permissions grants visibility. */
    permissions?: string[];
    /** Any one of these role names grants visibility. */
    roles?: string[];
    /** Useful for keeping the teacher portal separate from administrative navigation. */
    excludeRoles?: string[];
}

/** A clickable sidebar entry. Children are supported for future nested navigation. */
export interface MenuItem extends SidebarAccess {
    id: string;
    label: string;
    icon?: IconName;
    route?: string;
    /** Every URL that should make this item active; URLs themselves never change here. */
    matchRoutes?: string[];
    children?: MenuItem[];
    group?: string;
    tabOrder?: string[];
}

/** A sidebar section, shown only when it contains visible items. */
export interface MenuSection extends SidebarAccess {
    id: string;
    label: string;
    items: MenuItem[];
}

export interface SidebarAccessChecker {
    hasAnyPermission: (permissions: string[]) => boolean;
    hasAnyRole: (roles: string[]) => boolean;
}
