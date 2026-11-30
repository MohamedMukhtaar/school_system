import React from "react";
import { useSelector } from "react-redux";
import Icon, { IconName } from "../../components/Icon";
import { IRootState } from "../../store";
import { exportCsv, exportSheet, ExportFormat, fileStamp, Sheet } from "../../lib/spreadsheet";

/** Name of the signed-in user, recorded in the "User" column of settings tables. */
export const useActor = () => useSelector((state: IRootState) => state.auth.user?.name) || "Admin";

export const todayIso = () => new Date().toISOString().slice(0, 10);
export const nowIso = () => new Date().toISOString();
export const shortDate = (value: string) => { const d = new Date(value.length === 10 ? `${value}T00:00:00` : value); return Number.isNaN(d.getTime()) ? value || "—" : d.toLocaleDateString("en-US"); };
export const longDate = (value: string) => { const d = new Date(value.length === 10 ? `${value}T00:00:00` : value); return Number.isNaN(d.getTime()) ? value || "—" : d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }); };
export const money = (value: number, currency = "$") => `${currency} ${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const nextNumber = (rows: { id: string }[]) => String(rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1);
export const nextRef = (prefix: string, rows: { ref: string }[]) => `${prefix}-${String(rows.reduce((max, row) => Math.max(max, Number(row.ref.split("-").pop()) || 0), 0) + 1).padStart(4, "0")}`;

/** Small green on/off switch used in tables and the gateway header. */
export function Toggle({ on, onChange, label, disabled, tone = "green" }: { on: boolean; onChange: (next: boolean) => void; label?: string; disabled?: boolean; tone?: "green" | "orange" }) {
    return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={`set-toggle ${tone} ${on ? "on" : ""}`} onClick={() => onChange(!on)}><i/></button>;
}

/** Upper-case solid status badge (ACTIVE, FAILED, REVERSED …). */
export function Tag({ value }: { value: string }) {
    return <span className={`set-tag tag-${value.toLowerCase().replace(/\s+/g, "-")}`}>{value}</span>;
}

type HeadProps = {
    title: string;
    subtitle?: string;
    /** Rows for the PDF / Excel / Print buttons; omit to hide them. */
    sheet?: () => Sheet;
    onDownload?: boolean;
    onRefresh?: () => void;
    collapsed?: boolean;
    onCollapse?: () => void;
    children?: React.ReactNode;
};

/** Settings page heading: title, subtitle, the DreamPOS tool buttons and the primary action. */
export function SettingsHead({ title, subtitle, sheet, onDownload, onRefresh, collapsed, onCollapse, children }: HeadProps) {
    const run = (format: ExportFormat) => sheet && exportSheet(format, title, sheet(), subtitle);
    return <div className="set-head">
        <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <div className="set-head-tools">
            <ul className="table-top-head">
                {sheet && <li><button type="button" onClick={() => run("pdf")} title="Download PDF" aria-label="Download PDF"><img src="/assets/img/icons/pdf.svg" alt=""/></button></li>}
                {sheet && <li><button type="button" onClick={() => run("xlsx")} title="Download Excel" aria-label="Download Excel"><img src="/assets/img/icons/excel.svg" alt=""/></button></li>}
                {sheet && <li><button type="button" onClick={() => run("print")} title="Print" aria-label="Print"><Icon name="printer" size={16}/></button></li>}
                {sheet && onDownload && <li><button type="button" onClick={() => exportCsv(fileStamp(title), sheet())} title="Download CSV" aria-label="Download CSV"><Icon name="download" size={16}/></button></li>}
                {onRefresh && <li><button type="button" onClick={onRefresh} title="Refresh" aria-label="Refresh"><Icon name="refresh" size={16}/></button></li>}
                {onCollapse && <li><button type="button" onClick={onCollapse} title={collapsed ? "Expand" : "Collapse"} aria-label={collapsed ? "Expand" : "Collapse"} className={`set-collapse ${collapsed ? "is-collapsed" : ""}`}><Icon name="chevron" size={16}/></button></li>}
            </ul>
            {children}
        </div>
    </div>;
}

/** Underlined tab strip (Roles · Permissions, Accounts · Money Transfer · …). */
const tabIcons: Record<string, IconName> = {
    accounts: "wallet", transfer: "refresh", income: "receipt", waafi: "money",
    fees: "receipt", schemes: "award", students: "users", tax: "calculator", calculator: "calculator",
    roles: "shield", permissions: "key", class: "calendar", teacher: "clock", master: "dashboard", workload: "chart",
};

export function SettingsTabs<T extends string>({ tabs, active, onChange }: { tabs: { id: T; label: string; icon?: IconName }[]; active: T; onChange: (id: T) => void }) {
    return <div className="set-tabs" role="tablist">{tabs.map(tab => <button type="button" role="tab" aria-selected={active === tab.id} key={tab.id} className={active === tab.id ? "active" : ""} onClick={() => onChange(tab.id)}><Icon name={tab.icon || tabIcons[tab.id] || "book"} size={15}/><span>{tab.label}</span></button>)}</div>;
}
