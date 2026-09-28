/**
 * Interface for sidebar menu items
 */
export interface MenuItem {
    title: string;
    icon?: string;
    path?: string;
    children?: MenuItem[];
    isSection?: boolean;
    target?: string;
    permissions?: string[];
}
