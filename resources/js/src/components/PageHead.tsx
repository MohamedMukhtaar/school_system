import React from "react";
import { useT } from "../lib/i18n";
import Icon from "./Icon";
import { ExportFormat } from "../lib/spreadsheet";

type Props = {
    title: string;
    description?: string;
    /** Kept for API compatibility; the template page header has no breadcrumb. */
    breadcrumb?: string;
    /** DreamPOS "table-top-head" tools: download PDF, download Excel, print. */
    onExport?: (format: ExportFormat) => void;
    onRefresh?: () => void;
    children?: React.ReactNode;
};

/** DreamPOS page header: title + subtitle on the left, export / print / refresh tools and page buttons on the right. */
export default function PageHead({ title, description, onExport, onRefresh, children }: Props) {
    const { tr } = useT();

    return <div className="page-header no-print">

        <div className="add-item"><div className="page-title"><h4>{tr(title)}</h4>{description && <h6>{tr(description)}</h6>}</div></div>
        {(onExport || onRefresh) && <ul className="table-top-head">
            {onExport && <li><button onClick={() => onExport("pdf")} title={tr("Download PDF")} aria-label={tr("Download PDF")}><img src="/assets/img/icons/pdf.svg" alt=""/></button></li>}
           
            {onExport && <li><button onClick={() => onExport("xlsx")} title={tr("Download Excel")} aria-label={tr("Download Excel")}><img src="/assets/img/icons/excel.svg" alt=""/></button></li>}
          
            {onExport && <li><button onClick={() => onExport("print")} title={tr("Print")} aria-label={tr("Print")}><Icon name="printer" size={16}/></button></li>}
            
            {onRefresh && <li><button onClick={onRefresh} title={tr("Refresh")} aria-label={tr("Refresh")}><Icon name="refresh" size={16}/></button></li>}
        </ul>}
        
                {children && <div className="page-btn">{children}</div>}
    </div>;
}
