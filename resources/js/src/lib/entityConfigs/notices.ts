import React from "react";
import Icon from "../../components/Icon";
import type { EntityConfig } from "./types";
import { PATHS } from "./groups";
import { formatDate, todayIso } from "../schoolData";
import { askExportName } from "../spreadsheet";
import { openPrint } from "../spreadsheet/print";
import { useOptionalOrganization, type Organization } from "../../contexts/OrganizationContext";

const escapeHtml = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const url = (value?: string) => !value ? "" : value.startsWith("/") || /^https?:/i.test(value) ? value : `/${value}`;
const printNotice = async (row: Record<string, unknown>, organization?: Organization | null) => {
    const subject = String(row.title || "Notice");
    const documentName = await askExportName(subject, "print");
    if (!documentName) return;
    const school = escapeHtml(organization?.name || "School Management System");
    const logo = url(organization?.logo_url);
    const contacts = [organization?.phone && `☎ ${organization.phone}`, organization?.website_url && `🌐 ${organization.website_url}`, organization?.email && `✉ ${organization.email}`].filter(Boolean);
    openPrint(documentName, `
      <article class="notice-letter">
        <header class="letterhead">
          <div class="brand-ribbon"><i></i><b>Home of Quality Education</b></div>
          <div class="brand-main">
            <div class="brand-name">${school}</div>
            ${logo ? `<img src="${escapeHtml(logo)}" alt="${school} logo"/>` : `<div class="logo-fallback">${school.slice(0, 1)}</div>`}
            <div class="brand-name brand-name-right">${school}</div>
          </div>
        </header>
        <main>
          <p class="letter-line"><b>Date:</b> ${escapeHtml(formatDate(String(row.date || "")))}</p>
          <p class="letter-line"><b>Ku:</b> ${escapeHtml(String(row.audience || "Dhammaan cidda ay khusayso"))}</p>
          <h1><span>Ujeeddo:</span> ${escapeHtml(subject)}</h1>
          <div class="letter-body">${escapeHtml(String(row.body || ""))}</div>
          ${row.conclusion ? `<div class="letter-conclusion">${escapeHtml(String(row.conclusion))}</div>` : ""}
          ${row.signatory ? `<div class="letter-signature">${escapeHtml(String(row.signatory))}</div>` : ""}
        </main>
        <footer><div class="footer-gold"></div><div class="footer-contact">${contacts.length ? contacts.map(item => `<span>${escapeHtml(item)}</span>`).join("") : `<span>${school}</span>`}</div></footer>
      </article>
      <style>
        @page{size:A4 portrait;margin:0}.notice-letter{position:relative;min-height:297mm;color:#111;background:#fff;padding-bottom:31mm;font-family:Georgia,'Times New Roman',serif}
        .letterhead{height:42mm;margin-bottom:12mm}.brand-ribbon{height:12mm;background:#9695c8;color:#fff;display:flex;align-items:center;justify-content:flex-end;padding-right:20mm;font:700 17px/1.1 Arial,sans-serif;letter-spacing:2px;position:relative}
        .brand-ribbon i{position:absolute;left:0;top:0;width:46%;height:100%;background:#78cdb0;clip-path:polygon(0 0,95% 0,100% 100%,0 100%)}
        .brand-main{height:30mm;display:grid;grid-template-columns:1fr 34mm 1fr;align-items:center;padding:2mm 16mm 0;gap:8mm;color:#8888bd}
        .brand-main img{max-width:31mm;max-height:27mm;margin:auto}.logo-fallback{width:25mm;height:25mm;border:2px solid #78cdb0;border-radius:50%;display:grid;place-items:center;margin:auto;font:700 28px Arial;color:#777bb4}
        .brand-name{font:500 22px/1.05 Arial,sans-serif;letter-spacing:.5px}.brand-name-right{text-align:right}
        main{padding:0 17mm 12mm}.letter-line{font:14px/1.4 Arial,sans-serif;margin:0 0 3mm}.letter-line b{display:inline-block;min-width:12mm}
        main h1{font:700 21px/1.35 Arial,sans-serif;margin:3mm 0 8mm}main h1 span{font-weight:800}.letter-body,.letter-conclusion{white-space:pre-wrap;font-size:16px;line-height:1.75;text-align:justify;margin:0 0 6mm}
        .letter-signature{margin-top:16mm;font:700 16px/1.4 Arial,sans-serif}.notice-letter footer{position:absolute;left:0;right:0;bottom:0;height:22mm;background:#9493c7;padding:0 14mm;color:#fff;font:600 11px Arial,sans-serif}
        .footer-gold{height:4mm;background:#f5ce78;margin:0 3mm 5mm}.footer-contact{display:flex;justify-content:center;gap:12mm;align-items:center}.footer-contact span{white-space:nowrap}
      </style>`, false);
};

function NoticePrintButton({ row }: { row: Record<string, unknown> }) {
    const context = useOptionalOrganization();
    return React.createElement("button", { type: "button", className: "text-button", onClick: () => void printNotice(row, context?.organization) }, React.createElement(Icon, { name: "printer", size: 14 }), " Print");
}

export const NOTICE_MODULES: EntityConfig[] = [{
    key: "notices", path: PATHS.notices, group: "notices", title: "Notices", singular: "Notice",
    description: "Write clear school notices with a title, message, conclusion and signatory.",
    idMode: "auto", idPrefix: "NTC-", idLabel: "Notice ID", primary: "title", dateFilter: "date", hasDetails: true,
    fields: [
        { key: "title", label: "Title / Subject", required: true, placeholder: "e.g. Term 1 Exam Schedule Notice" },
        { key: "audience", label: "To / Audience", placeholder: "e.g. Graduating students" },
        { key: "date", label: "Notice Date", required: true, type: "date", default: () => todayIso() },
        { key: "body", label: "Message Body", required: true, type: "textarea", full: true, list: false, placeholder: "Write the official notice message..." },
        { key: "conclusion", label: "Conclusion", type: "textarea", full: true, list: false, placeholder: "Optional closing note" },
        { key: "signatory", label: "Office / Signatory", placeholder: "e.g. Examination Office" },
        { key: "status", label: "Status", required: true, type: "select", options: ["Draft", "Published", "Archived"], default: "Draft" },
    ],
    extraColumns: () => [{ key: "print", header: "Print", render: row => React.createElement(NoticePrintButton, { row }) }],
}];
