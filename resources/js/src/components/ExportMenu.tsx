import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { ExportFormat } from "../lib/spreadsheet";

const options: { format: ExportFormat; label: string; hint: string }[] = [
    { format: "xlsx", label: "Excel (.xlsx)", hint: "Opens in Excel / Sheets" },
    { format: "csv", label: "CSV (.csv)", hint: "Plain comma-separated" },
    { format: "pdf", label: "PDF / Print", hint: "Print or save as PDF" },
];

export default function ExportMenu({ onExport, label = "Export", className = "" }: { onExport: (format: ExportFormat) => void; label?: string; className?: string }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const close = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
        const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", close);
        document.addEventListener("keydown", escape);
        return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", escape); };
    }, [open]);

    return <div className={`dt-dropdown ${className}`} ref={ref}>
        <button type="button" className="btn btn-light dt-export" onClick={() => setOpen(!open)} aria-expanded={open}><Icon name="download" size={15}/>{label}<Icon name="chevron" size={13}/></button>
        {open && <div className="dt-menu" role="menu">{options.map(option => <button key={option.format} role="menuitem" onClick={() => { setOpen(false); onExport(option.format); }}>
            <span className={`dt-menu-icon ${option.format}`}><Icon name={option.format === "pdf" ? "printer" : "file"} size={15}/></span><span><b>{option.label}</b><small>{option.hint}</small></span>
        </button>)}</div>}
    </div>;
}
