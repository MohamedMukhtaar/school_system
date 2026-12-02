import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../lib/i18n";
import Icon from "./Icon";

/** `pick` is the one-line text shown in dropdowns (e.g. "Khadija Nur--612004100"); `label` is what tables show. */
export type Choice = { value: string; label: string; hint?: string; pick?: string };
const shown = (c: Choice) => c.pick || c.label;

type MenuPos = { top?: number; bottom?: number; left: number; width: number; maxHeight: number };

/** Searchable dropdown (DreamPOS react-select look) rendered in a viewport portal so modals never clip or scroll. */
export default function SearchSelect({ value, onChange, choices, placeholder = "Select", disabled }: { value: string; onChange: (value: string) => void; choices: Choice[]; placeholder?: string; disabled?: boolean }) {
    const { tr } = useT();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);
    const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
    const ref = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const selected = choices.find(c => c.value === value);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        // hints are not shown but still searchable (e.g. admission number, class)
        const digits = q.replace(/\D/g, "");
        return (q ? choices.filter(c => { const text = `${shown(c)} ${c.label} ${c.value} ${c.hint || ""}`.toLowerCase(); return text.includes(q) || (digits.length >= 3 && text.replace(/\D/g, "").includes(digits)); }) : choices).slice(0, 150);
    }, [choices, query]);

    useEffect(() => {
        if (!open) { setMenuPos(null); return; }
        setActive(0);
        const place = () => {
            const rect = ref.current?.getBoundingClientRect();
            if (!rect) return;
            const margin = 10;
            const width = Math.min(Math.max(rect.width, 220), Math.max(0, window.innerWidth - margin * 2));
            const left = Math.min(Math.max(margin, rect.left), Math.max(margin, window.innerWidth - width - margin));
            const spaceBelow = window.innerHeight - rect.bottom - margin;
            const spaceAbove = rect.top - margin;
            const openBelow = spaceBelow >= 210 || spaceBelow >= spaceAbove;
            const available = (openBelow ? spaceBelow : spaceAbove) - 52;
            const maxHeight = Math.max(96, Math.min(240, Math.floor(available)));
            setMenuPos(openBelow
                ? { top: rect.bottom + 4, left, width, maxHeight }
                : { bottom: window.innerHeight - rect.top + 4, left, width, maxHeight });
        };
        place();
        const frame = window.requestAnimationFrame(() => search.current?.focus({ preventScroll: true }));
        const close = (event: MouseEvent) => {
            const target = event.target as Node;
            if (!ref.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
        };
        document.addEventListener("mousedown", close);
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true);
        return () => {
            window.cancelAnimationFrame(frame);
            document.removeEventListener("mousedown", close);
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
        };
    }, [open]);

    const pick = (choice: Choice) => { onChange(choice.value); setOpen(false); setQuery(""); };

    return <div className={`search-select ${open ? "is-open" : ""}`} ref={ref}>
        <button type="button" className="search-select-control" disabled={disabled} onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}>
            <span className={selected ? "" : "placeholder"}>{selected ? tr(shown(selected)) : tr(placeholder)}</span>
            <Icon name="chevron" size={14}/>
        </button>
        {open && menuPos && createPortal(<div
            ref={menuRef}
            className="search-select-menu search-select-menu-portal"
            role="listbox"
            style={{
                position: "fixed",
                left: menuPos.left,
                width: menuPos.width,
                ...(menuPos.top !== undefined ? { top: menuPos.top } : { bottom: menuPos.bottom }),
                right: "auto",
            }}
        >
            <div className="search-select-search"><Icon name="search" size={14}/><input ref={search} value={query} placeholder={tr("Type to search")} onChange={e => { setQuery(e.target.value); setActive(0); }}
                onKeyDown={e => {
                    if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(filtered.length - 1, i + 1)); }
                    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
                    else if (e.key === "Enter") { e.preventDefault(); if (filtered[active]) pick(filtered[active]); }
                    else if (e.key === "Escape") setOpen(false);
                }}/></div>
            <div className="search-select-options" style={{ maxHeight: menuPos.maxHeight }}>
                {value && <button type="button" className="search-select-clear" onClick={() => { onChange(""); setOpen(false); }}>{tr("Clear selection")}</button>}
                {filtered.map((choice, i) => <button type="button" key={choice.value} role="option" aria-selected={choice.value === value} className={`${choice.value === value ? "selected" : ""} ${i === active ? "active" : ""}`} onMouseEnter={() => setActive(i)} onClick={() => pick(choice)}>
                    <span>{tr(shown(choice))}</span>
                </button>)}
                {!filtered.length && <p>{tr("No matches")}</p>}
            </div>
        </div>, document.body)}
    </div>;
}
