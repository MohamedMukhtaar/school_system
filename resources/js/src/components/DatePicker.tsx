import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";

type Props = {
    value: string;
    onChange: (value: string) => void;
    min?: string;
    max?: string;
    disabled?: boolean;
    placeholder?: string;
    ariaLabel?: string;
};

const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const parseIsoDate = (value: string): Date | undefined => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return undefined;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? undefined : date;
};

const isoDate = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const sameDay = (left: Date, right: Date) => isoDate(left) === isoDate(right);
const displayDate = (value: string) => {
    const date = parseIsoDate(value);
    return date ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date) : "";
};

/** School-styled calendar that keeps the database's YYYY-MM-DD values intact. */
export default function DatePicker({ value, onChange, min, max, disabled, placeholder = "Select date", ariaLabel }: Props) {
    const selected = parseIsoDate(value);
    const today = useMemo(() => new Date(), []);
    const [open, setOpen] = useState(false);
    const [month, setMonth] = useState(() => new Date((selected || today).getFullYear(), (selected || today).getMonth(), 1));
    const [popupPosition, setPopupPosition] = useState<{ top: number; left: number; width: number } | null>(null);
    const pickerId = useId();
    const root = useRef<HTMLDivElement>(null);
    const calendar = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (selected && !open) setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
    }, [value, open]); // value is deliberately the dependency; it also clears invalid external values.

    useEffect(() => {
        const close = (event: MouseEvent) => {
            const target = event.target as Node;
            if (root.current && !root.current.contains(target) && !calendar.current?.contains(target)) setOpen(false);
        };
        const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", close);
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("mousedown", close);
            document.removeEventListener("keydown", escape);
        };
    }, []);

    // The calendar is rendered in a portal, not inside a scrolling modal/table.
    // That prevents it being clipped and lets it flip into the visible viewport.
    useEffect(() => {
        if (!open) {
            setPopupPosition(null);
            return;
        }
        const place = () => {
            const anchor = root.current?.getBoundingClientRect();
            if (!anchor) return;
            const margin = 10;
            const width = Math.min(310, Math.max(0, window.innerWidth - margin * 2));
            const height = calendar.current?.offsetHeight || 338;
            const spaceBelow = window.innerHeight - anchor.bottom - margin;
            const spaceAbove = anchor.top - margin;
            let top = anchor.bottom + 7;
            if (spaceBelow < height && spaceAbove > spaceBelow) top = anchor.top - height - 7;
            top = Math.min(Math.max(margin, top), Math.max(margin, window.innerHeight - height - margin));
            const left = Math.min(Math.max(margin, anchor.left), Math.max(margin, window.innerWidth - width - margin));
            setPopupPosition({ top, left, width });
        };
        place();
        const frame = window.requestAnimationFrame(place);
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true);
        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
        };
    }, [open]);

    const calendarDays = useMemo(() => {
        const first = new Date(month.getFullYear(), month.getMonth(), 1);
        const firstVisible = new Date(month.getFullYear(), month.getMonth(), 1 - first.getDay());
        return Array.from({ length: 42 }, (_, index) => {
            const date = new Date(firstVisible.getFullYear(), firstVisible.getMonth(), firstVisible.getDate() + index);
            return { date, inMonth: date.getMonth() === month.getMonth() };
        });
    }, [month]);

    const valid = (date: Date) => {
        const iso = isoDate(date);
        return (!min || iso >= min) && (!max || iso <= max);
    };
    const previousMonth = () => setMonth(current => new Date(current.getFullYear(), current.getMonth() - 1, 1));
    const nextMonth = () => setMonth(current => new Date(current.getFullYear(), current.getMonth() + 1, 1));
    const choose = (date: Date) => {
        if (!valid(date)) return;
        onChange(isoDate(date));
        setOpen(false);
    };

    return <div className="school-date-picker" ref={root}>
        <button type="button" className="school-date-input" disabled={disabled} onClick={() => setOpen(current => !current)} aria-haspopup="dialog" aria-expanded={open} aria-controls={pickerId} aria-label={ariaLabel || placeholder}>
            <span className={value ? "" : "placeholder"}>{displayDate(value) || placeholder}</span>
            <Icon name="calendar" size={17}/>
        </button>
        {open && popupPosition && createPortal(<div ref={calendar} id={pickerId} className="school-calendar school-calendar-portal" style={popupPosition} role="dialog" aria-label={ariaLabel || "Choose date"}>
            <div className="school-calendar-head">
                <button type="button" onClick={previousMonth} aria-label="Previous month"><Icon name="chevron" size={17}/></button>
                <b>{new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(month)}</b>
                <button type="button" onClick={nextMonth} aria-label="Next month"><Icon name="chevron" size={17}/></button>
            </div>
            <div className="school-calendar-weekdays">{weekdayNames.map(day => <span key={day}>{day}</span>)}</div>
            <div className="school-calendar-days">{calendarDays.map(({ date, inMonth }) => {
                const isSelected = !!selected && sameDay(date, selected);
                const isToday = sameDay(date, today);
                return <button key={isoDate(date)} type="button" disabled={!valid(date)} onClick={() => choose(date)} className={`${inMonth ? "" : "outside"} ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}`.trim()} aria-pressed={isSelected}>{date.getDate()}</button>;
            })}</div>
            <div className="school-calendar-foot"><button type="button" onClick={() => choose(today)} disabled={!valid(today)}>Today</button>{value && <button type="button" onClick={() => { onChange(""); setOpen(false); }}>Clear</button>}</div>
        </div>, document.body)}
    </div>;
}
