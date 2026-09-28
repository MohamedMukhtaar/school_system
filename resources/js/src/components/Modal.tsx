import React, { useEffect } from "react";
import Icon from "./Icon";

export default function Modal({ open, title, subtitle, children, onClose, footer, size = "normal", variant = "form" }: { open: boolean; title: string; subtitle?: string; children: React.ReactNode; onClose: () => void; footer?: React.ReactNode; size?: "normal" | "wide"; variant?: "form" | "confirm" }) {
    useEffect(() => { if (!open) return; const close = (event: KeyboardEvent) => event.key === "Escape" && onClose(); document.addEventListener("keydown", close); document.body.classList.add("modal-open"); return () => { document.removeEventListener("keydown", close); document.body.classList.remove("modal-open"); }; }, [open, onClose]);
    if (!open) return null;
    return <div className="modal-layer" role="dialog" aria-modal="true"><button className="modal-backdrop" onClick={onClose} aria-label="Close modal"/><div className={`modal-card ${size === "wide" ? "modal-wide" : ""} ${variant === "confirm" ? "confirm-modal" : ""}`}>{variant === "confirm" ? <><div className="confirm-content"><span className="confirm-trash"><Icon name="delete" size={23}/></span><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}{children}</div>{footer && <div className="confirm-footer">{footer}</div>}</> : <><div className="modal-header"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="modal-close" onClick={onClose}><Icon name="close" size={15}/></button></div><div className="modal-body">{children}</div>{footer && <div className="modal-footer">{footer}</div>}</>}</div></div>;
}
