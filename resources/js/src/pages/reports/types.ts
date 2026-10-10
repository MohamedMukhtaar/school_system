import { ReactNode } from "react";
import { IconName } from "../../components/Icon";
import { Column } from "../../components/DataTable";
import { ChartItem } from "../../components/Charts";
import { useReportData } from "./useReportData";

export type FilterKey =
    | "class"
    | "level"
    | "gender"
    | "exam"
    | "status"
    | "subject"
    | "from"
    | "to"
    | "employee"
    | "account"
    | "charge"
    | "student"
    | "scope"
    | "rank"
    | "limit";
export type Kpi = { label: string; value: ReactNode; hint?: string; tone?: string };
export type Chart = {
    title: string;
    subtitle?: string;
    kind: "bar" | "column" | "donut";
    items: ChartItem[];
    suffix?: string;
    max?: number;
    center?: ReactNode;
    caption?: string;
    decimals?: number;
};
export type Built = {
    kpis: Kpi[];
    charts: Chart[];
    columns: Column<any>[];
    rows: { id: string }[];
    sort?: { key: string; dir: "asc" | "desc" };
};
export type Ctx = ReturnType<typeof useReportData>;
export type ReportDef = {
    slug: string;
    title: string;
    category: string;
    icon: IconName;
    description: string;
    filters: FilterKey[];
    build: (ctx: Ctx, f: Record<FilterKey, string>) => Built;
};
