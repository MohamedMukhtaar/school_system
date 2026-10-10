// Shared spreadsheet types.

export type Cell = string | number | null | undefined;
export type Sheet = { headers: string[]; rows: Cell[][] };
export type ParsedRow = Record<string, string>;
