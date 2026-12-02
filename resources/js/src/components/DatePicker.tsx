import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MONTHS_BY_LANG, useT, WEEKDAYS_BY_LANG } from "../lib/i18n";
import Icon from "./Icon";

type Props = {
    value: string;
    onChange: (value: string) => void;
    mode?: "date" | "month";
    min?: string;
    max?: string;
    disabled?: boolean;
    placeholder?: string;
    ariaLabel?: string;
};

const parseIsoDate = (value: string): Date | undefined => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return undefined;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? undefined : date;
};

const parseIsoMonth = (value: string): { year: number; month: number } | undefined => {
    const match = /^(\d{4})-(\d{2})$/.exec(value);
    if (!match) return undefined;
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    if (monthIndex < 0 || monthIndex > 11) return undefined;
    return { year, month: monthIndex };
};

const isoDate = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const isoMonth = (year: number, monthIndex: number) => `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
const sameDay = (left: Date, right: Date) => isoDate(left) === isoDate(right);
const displayDate = (value: string) => {
    const date = parseIsoDate(value);
    return date ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date) : "";
};

/** School-styled calendar that keeps the database's YYYY-MM-DD (or YYYY-MM) values intact. */
export default function DatePicker({ value, onChange, mode = "date", min, max, disabled, placeholder, ariaLabel }: Props) {
    const { lang, tr } = useT();
    const weekdayNames = WEEKDAYS_BY_LANG[lang];
    const monthLabel = (d: Date) => `${MONTHS_BY_LANG[lang][d.getMonth()]} ${d.getFullYear()}`;
    const selected = parseIsoDate(value);
    const selectedMonth = parseIsoMonth(value);
    const today = useMemo(() => new Date(), []);
    const [open, setOpen] = useState(false);
    const [view, setView] = useState<"days" | "months" | "years">(mode === "month" ? "months" : "days");
    const [month, setMonth] = useState(() =>
        selectedMonth
            ? new Date(selectedMonth.year, selectedMonth.month, 1)
            : new Date((selected || today).getFullYear(), (selected || today).getMonth(), 1),
    );
    const [popupPosition, setPopupPosition] = useState<{ top: number; left: number; width: number } | null>(null);
    const pickerId = useId();
    const root = useRef<HTMLDivElement>(null);
    const calendar = useRef<HTMLDivElement>(null);
    const activeYearRef = useRef<HTMLButtonElement>(null);
    const years = useMemo(() => {
        const end = Math.max(today.getFullYear() + 15, 2040);
        return Array.from({ length: end - 1940 + 1 }, (_, i) => 1940 + i);
    }, [today]);

    useEffect(() => {
        if (!open) {
            setView(mode === "month" ? "months" : "days");
            if (mode === "month" && selectedMonth) setMonth(new Date(selectedMonth.year, selectedMonth.month, 1));
            else if (selected) setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
        }
    }, [value, open, mode]); // value is deliberately the dependency; it also clears invalid external values.

    useEffect(() => {
        if (open && view === "years") {
            const frame = window.requestAnimationFrame(() => activeYearRef.current?.scrollIntoView({ block: "center" }));
            return () => window.cancelAnimationFrame(frame);
        }
    }, [open, view]);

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
    const validMonth = (year: number, monthIndex: number) => {
        const ym = isoMonth(year, monthIndex);
        return (!min || ym >= min.slice(0, 7)) && (!max || ym <= max.slice(0, 7));
    };
    const stepPrev = () => setMonth(current => {
        if (view === "years") return new Date(Math.max(1940, current.getFullYear() - 12), current.getMonth(), 1);
        if (view === "months") return new Date(current.getFullYear() - 1, current.getMonth(), 1);
        return new Date(current.getFullYear(), current.getMonth() - 1, 1);
    });
    const stepNext = () => setMonth(current => {
        if (view === "years") return new Date(Math.min(years[years.length - 1], current.getFullYear() + 12), current.getMonth(), 1);
        if (view === "months") return new Date(current.getFullYear() + 1, current.getMonth(), 1);
        return new Date(current.getFullYear(), current.getMonth() + 1, 1);
    });
    const pickYear = (year: number) => {
        setMonth(current => new Date(year, current.getMonth(), 1));
        setView("months");
    };
    const pickMonthInDate = (monthIndex: number) => {
        setMonth(current => new Date(current.getFullYear(), monthIndex, 1));
        setView("days");
    };
    const choose = (date: Date) => {
        if (!valid(date)) return;
        onChange(isoDate(date));
        setOpen(false);
    };
    const chooseMonth = (year: number, monthIndex: number) => {
        if (!validMonth(year, monthIndex)) return;
        onChange(isoMonth(year, monthIndex));
        setOpen(false);
    };

    const effectivePlaceholder = placeholder || (mode === "month" ? "Select month" : "Select date");
    const shownText = mode === "month"
        ? (selectedMonth ? `${MONTHS_BY_LANG[lang][selectedMonth.month]} ${selectedMonth.year}` : "")
        : displayDate(value);
    const activeYear = month.getFullYear();
    const activeMonthName = MONTHS_BY_LANG[lang][month.getMonth()];

    return <div className="school-date-picker" ref={root}>
        <button type="button" className="school-date-input" disabled={disabled} onClick={() => setOpen(current => !current)} aria-haspopup="dialog" aria-expanded={open} aria-controls={pickerId} aria-label={tr(ariaLabel || effectivePlaceholder)}>
            <span className={value ? "" : "placeholder"}>{shownText || tr(effectivePlaceholder)}</span>
            <Icon name="calendar" size={17}/>
        </button>
        {open && popupPosition && createPortal(<div ref={calendar} id={pickerId} className="school-calendar school-calendar-portal" style={popupPosition} role="dialog" aria-label={tr(ariaLabel || effectivePlaceholder)}>
            <div className="school-calendar-head">
                <button type="button" onClick={stepPrev} aria-label={view === "days" ? "Previous month" : "Previous year"}><Icon name="chevron" size={17}/></button>
                <div className="school-calendar-title-btns">
                    {view === "days" && <button type="button" className="school-calendar-switch" onClick={() => setView("months")} title="Choose month">{activeMonthName}</button>}
                    <button type="button" className={`school-calendar-switch ${view === "years" ? "is-active" : ""}`} onClick={() => setView(current => current === "years" ? (mode === "month" ? "months" : "days") : "years")} title="Choose year">{activeYear}</button>
                </div>
                <button type="button" onClick={stepNext} aria-label={view === "days" ? "Next month" : "Next year"}><Icon name="chevron" size={17}/></button>
            </div>
            {view === "years" ? (
                <>
                    <div className="school-calendar-years">
                        {years.map(year => {
                            const isSelected = (mode === "month" ? selectedMonth?.year : selected?.getFullYear()) === year;
                            const isViewed = activeYear === year;
                            const isCurrent = today.getFullYear() === year;
                            return <button key={year} ref={isViewed ? activeYearRef : undefined} type="button" onClick={() => pickYear(year)} className={`${isSelected ? "selected" : isViewed ? "viewed" : ""} ${isCurrent ? "today" : ""}`.trim()}>{year}</button>;
                        })}
                    </div>
                    <div className="school-calendar-foot">
                        <button type="button" onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setView(mode === "month" ? "months" : "days"); }}>{tr("Today")}</button>
                        {value && <button type="button" onClick={() => { onChange(""); setOpen(false); }}>{tr("Clear")}</button>}
                    </div>
                </>
            ) : view === "months" ? (
                <>
                    <div className="school-calendar-months">
                        {MONTHS_BY_LANG[lang].map((name, idx) => {
                            const isSelected = mode === "month"
                                ? (!!selectedMonth && selectedMonth.year === activeYear && selectedMonth.month === idx)
                                : (!!selected && selected.getFullYear() === activeYear && selected.getMonth() === idx);
                            const isCurrent = today.getFullYear() === activeYear && today.getMonth() === idx;
                            return <button key={name} type="button" disabled={mode === "month" && !validMonth(activeYear, idx)} onClick={() => mode === "month" ? chooseMonth(activeYear, idx) : pickMonthInDate(idx)} className={`${isSelected ? "selected" : ""} ${isCurrent ? "today" : ""}`.trim()} aria-pressed={isSelected}>{name.slice(0, 3)}</button>;
                        })}
                    </div>
                    <div className="school-calendar-foot">
                        <button type="button" onClick={() => mode === "month" ? chooseMonth(today.getFullYear(), today.getMonth()) : (() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setView("days"); })()} disabled={mode === "month" && !validMonth(today.getFullYear(), today.getMonth())}>{tr(mode === "month" ? "This month" : "Today")}</button>
                        {value && <button type="button" onClick={() => { onChange(""); setOpen(false); }}>{tr("Clear")}</button>}
                    </div>
                </>
            ) : (
                <>
                    <div className="school-calendar-weekdays">{weekdayNames.map(day => <span key={day}>{day}</span>)}</div>
                    <div className="school-calendar-days">{calendarDays.map(({ date, inMonth }) => {
                        const isSelected = !!selected && sameDay(date, selected);
                        const isToday = sameDay(date, today);
                        return <button key={isoDate(date)} type="button" disabled={!valid(date)} onClick={() => choose(date)} className={`${inMonth ? "" : "outside"} ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}`.trim()} aria-pressed={isSelected}>{date.getDate()}</button>;
                    })}</div>
                    <div className="school-calendar-foot"><button type="button" onClick={() => choose(today)} disabled={!valid(today)}>{tr("Today")}</button>{value && <button type="button" onClick={() => { onChange(""); setOpen(false); }}>{tr("Clear")}</button>}</div>
                </>
            )}
        </div>, document.body)}
    </div>;
}
