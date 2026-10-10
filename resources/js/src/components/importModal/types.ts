export type ImportField = {
    key: string;
    label: string;
    required?: boolean;
    aliases?: string[];
    /** Allowed values (matched case-insensitively and normalised to this spelling). */
    options?: string[];
    type?: "text" | "number" | "date" | "email";
    min?: number;
    max?: number;
    hint?: string;
};

export type Parsed<T> = { line: number; values: Record<string, string>; row?: T; errors: string[]; exists: boolean };

/** Entity-specific conversion. Receives normalised values keyed by field.key. */
export type BuildRow<T> = (values: Record<string, string>, line: number) => { row?: T; errors: string[] };

export type ImportCounts = { created: number; updated: number };

export type ImportModalProps<T extends { id: string }> = {
    open: boolean;
    onClose: () => void;
    title: string;
    fields: ImportField[];
    existingIds: Set<string>;
    /** Entity-specific conversion. Receives normalised values keyed by field.key. */
    build: BuildRow<T>;
    onImport: (rows: T[]) => ImportCounts | Promise<ImportCounts>;
    sampleRows?: string[][];
};
