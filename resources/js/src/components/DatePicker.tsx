import { useEffect, useId, useMemo, useRef, useState } from "react";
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
    const pickerId = useId();
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (selected && !open) setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
    }, [value, open]); // value is deliberately the dependency; it also clears invalid external values.

    useEffect(() => {
        const close = (event: MouseEvent) => {
            if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
        };
        const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", close);
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("mousedown", close);
            document.removeEventListener("keydown", escape);
        };
    }, []);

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
        {open && <div id={pickerId} className="school-calendar" role="dialog" aria-label={ariaLabel || "Choose date"}>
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
        </div>}
    </div>;
}
