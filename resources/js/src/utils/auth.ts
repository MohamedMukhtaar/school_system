import { IUser } from "../types";
import { storageUtil } from "./storage";
import { resolvedItemRoute, visibleSidebarSections } from "../lib/sidebar";
import type { MenuItem } from "../types/sidebar";

/**
 * Authentication utility functions for user management and security
 */
export const authUtils = {
    /**
     * Check if user is authenticated based on token presence
     */
    isAuthenticated(): boolean {
        return !!storageUtil.getToken();
    },

    /**
     * Get current user from storage
     */
    getCurrentUser(): IUser | null {
        return storageUtil.getUser<IUser>();
    },

    /**
     * Check if user has specific role
     */
    hasRole(role: string): boolean {
        const user = this.getCurrentUser();
        return !!user?.roles?.some(userRole => userRole.name.toLowerCase() === role.toLowerCase());
    },

    /**
     * Check if user has specific permission
     */
    hasPermission(permission: string): boolean {
        const user = this.getCurrentUser();

        if (!user || !user.permissions) {
            return false;
        }

        return user.permissions.some((perm) => perm.name === permission);
    },

    /**
     * Check if user has any of the required permissions
     */
    hasAnyPermission(permissions: string[]): boolean {
        const user = this.getCurrentUser();

        if (!user || !user.permissions) {
            return false;
        }

        return permissions.some((permission) =>
            user.permissions!.some((perm) => perm.name === permission)
        );
    },

    /** Check the user's Spatie roles without treating every signed-in user as a role match. */
    hasAnyRole(roles: string[]): boolean {
        const user = this.getCurrentUser();
        if (!user?.roles?.length) return false;
        const required = new Set(roles.map(role => role.toLowerCase()));
        return user.roles.some(role => required.has(role.name.toLowerCase()));
    },

    /**
     * Get user's first accessible page based on sidebar menu and permissions
     * @returns The path of the first accessible page, or '/dashboard' as fallback
     */
    getHomePage(): string {
        const sections = visibleSidebarSections({
            hasAnyPermission: (permissions) => this.hasAnyPermission(permissions),
            hasAnyRole: (roles) => this.hasAnyRole(roles),
        });

        // Find the first accessible item in the same config the sidebar renders.
        const findFirstPath = (items: MenuItem[]): string | null => {
            for (const item of items) {
                const route = resolvedItemRoute(item, (permission) => this.hasPermission(permission));
                if (route) {
                    return route;
                }

                // If item has children, check them
                if (item.children && item.children.length > 0) {
                    const childPath = findFirstPath(item.children);
                    if (childPath) {
                        return childPath;
                    }
                }
            }
            return null;
        };

        const firstPath = sections.map(section => findFirstPath(section.items)).find((path): path is string => !!path);

        // Return the first accessible path or dashboard as fallback
        return firstPath || '/dashboard';
    },

    /**
     * Log security events for auditing
     */
    logSecurityEvent(eventType: string, eventData: Record<string, any>): void {
        // In production, implement actual logging to server or monitoring service
        // For development, just log to console
        if (import.meta.env.DEV) {
            console.log(`[Security Event] ${eventType}:`, eventData);
        }
    },
};
