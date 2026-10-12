import React from "react";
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

    return <div className="page-header no-print">

        <div className="add-item"><div className="page-title"><h4>{title}</h4>{description && <h6>{description}</h6>}</div></div>
        {(onExport || onRefresh) && <ul className="table-top-head">
            {onExport && <li><button onClick={() => onExport("pdf")} title="Download PDF" aria-label="Download PDF"><img src="/assets/img/icons/pdf.svg" alt=""/></button></li>}
           
            {onExport && <li><button onClick={() => onExport("xlsx")} title="Download Excel" aria-label="Download Excel"><img src="/assets/img/icons/excel.svg" alt=""/></button></li>}
          
            {onExport && <li><button onClick={() => onExport("print")} title="Print" aria-label="Print"><Icon name="printer" size={16}/></button></li>}
            
            {onRefresh && <li><button onClick={onRefresh} title="Refresh" aria-label="Refresh"><Icon name="refresh" size={16}/></button></li>}
        </ul>}
        
                {children && <div className="page-btn">{children}</div>}
    </div>;
}
