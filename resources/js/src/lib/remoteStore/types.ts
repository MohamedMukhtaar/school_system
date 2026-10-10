import type { RemoteStore } from "./RemoteStore";

export type Json = Record<string, any>;
export type RemoteRow = { id: string; apiId?: number; [key: string]: any };

export type RemoteSpec<T extends RemoteRow> = {
    /** API resource name, e.g. "academic-years". */
    resource: string;
    /** Extra list query, e.g. "status=active". */
    query?: string;
    toUi: (row: Json) => T;
    /** creating = a new record (the server then gives it its reference number). */
    toApi: (row: Partial<T>, creating: boolean) => Json;
    /** Stores this one refers to (loaded first, so ids can be translated both ways). */
    deps?: () => RemoteStore<any>[];
    /** Save many rows with one request (POST /bulk); matching rows are updated by their natural key. */
    bulk?: boolean;
    /** Custom create (e.g. a student payment is spread over the open charges by the server). */
    create?: (row: Partial<T>) => Promise<Json | Json[]>;
    /** Rows hidden from the screen (e.g. reversed transfers). */
    visible?: (row: T) => boolean;
};
