export type Range = 5 | 10 | 20;

export const shortDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { day: "2-digit", month: "short" });
