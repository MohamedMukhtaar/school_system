import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";

export type Choice = { value: string; label: string; hint?: string };

/** Searchable dropdown (DreamPOS react-select look) for long lists such as students. */
export default function SearchSelect({ value, onChange, choices, placeholder = "Select", disabled }: { value: string; onChange: (value: string) => void; choices: Choice[]; placeholder?: string; disabled?: boolean }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);
    const ref = useRef<HTMLDivElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const selected = choices.find(c => c.value === value);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (q ? choices.filter(c => `${c.label} ${c.value} ${c.hint || ""}`.toLowerCase().includes(q)) : choices).slice(0, 150);
    }, [choices, query]);

    useEffect(() => {
        if (!open) return;
        setActive(0);
        setTimeout(() => search.current?.focus(), 0);
        const close = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
        document.addEventListener("mousedown", close);
        return () => document.removeEventListener("mousedown", close);
    }, [open]);

    const pick = (choice: Choice) => { onChange(choice.value); setOpen(false); setQuery(""); };

    return <div className={`search-select ${open ? "is-open" : ""}`} ref={ref}>
        <button type="button" className="search-select-control" disabled={disabled} onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}>
            <span className={selected ? "" : "placeholder"}>{selected ? selected.label : placeholder}</span>
            <Icon name="chevron" size={14}/>
        </button>
        {open && <div className="search-select-menu" role="listbox">
            <div className="search-select-search"><Icon name="search" size={14}/><input ref={search} value={query} placeholder="Type to search" onChange={e => { setQuery(e.target.value); setActive(0); }}
                onKeyDown={e => {
                    if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(filtered.length - 1, i + 1)); }
                    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
                    else if (e.key === "Enter") { e.preventDefault(); if (filtered[active]) pick(filtered[active]); }
                    else if (e.key === "Escape") setOpen(false);
                }}/></div>
            <div className="search-select-options">
                {value && <button type="button" className="search-select-clear" onClick={() => { onChange(""); setOpen(false); }}>Clear selection</button>}
                {filtered.map((choice, i) => <button type="button" key={choice.value} role="option" aria-selected={choice.value === value} className={`${choice.value === value ? "selected" : ""} ${i === active ? "active" : ""}`} onMouseEnter={() => setActive(i)} onClick={() => pick(choice)}>
                    <span>{choice.label}</span>{choice.hint && <small>{choice.hint}</small>}
                </button>)}
                {!filtered.length && <p>No matches</p>}
            </div>
        </div>}
    </div>;
}
