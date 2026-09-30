import React from "react";
import Icon from "./Icon";

type Props = {
    title: string;
    description?: string;
    /** Kept for API compatibility; the template page header has no breadcrumb. */
    breadcrumb?: string;
    /** DreamPOS "table-top-head" icon tools. */
    onPdf?: () => void;
    onExcel?: () => void;
    onRefresh?: () => void;
    children?: React.ReactNode;
};

/** DreamPOS page header: title + subtitle on the left, PDF/Excel/refresh tools and page buttons on the right. */
export default function PageHead({ title, description, onPdf, onExcel, onRefresh, children }: Props) {
    return <div className="page-header no-print">
        <div className="add-item"><div className="page-title"><h4>{title}</h4>{description && <h6>{description}</h6>}</div></div>
        {(onPdf || onExcel || onRefresh) && <ul className="table-top-head">
            {onPdf && <li><button onClick={onPdf} title="Pdf" aria-label="Export PDF"><img src="/assets/img/icons/pdf.svg" alt=""/></button></li>}
            {onExcel && <li><button onClick={onExcel} title="Excel" aria-label="Export Excel"><img src="/assets/img/icons/excel.svg" alt=""/></button></li>}
            {onRefresh && <li><button onClick={onRefresh} title="Refresh" aria-label="Refresh"><Icon name="refresh" size={16}/></button></li>}
        </ul>}
        {children && <div className="page-btn">{children}</div>}
    </div>;
}
