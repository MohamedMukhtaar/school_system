/**
 * Interface for sidebar menu items
 */
export interface MenuItem {
    title: string;
    icon?: string;
    path?: string;
    /** Every page of the module (shown as tabs); the link is highlighted on any of them. */
    paths?: string[];
    children?: MenuItem[];
    isSection?: boolean;
    target?: string;
    permissions?: string[];
}
