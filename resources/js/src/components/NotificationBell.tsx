import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useT } from "../lib/i18n";
import Icon from "./Icon";
import axiosInstance from "../utils/axios";

type Note = { id: number; title: string; message: string; type: string; link: string | null; is_read: boolean; created_at: string };

const ago = (iso: string) => {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    return hours < 24 ? `${hours} h ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "2-digit" });
};

/** Header bell: the signed-in user's notifications from the database (leave and expense approvals …). */
export default function NotificationBell() {
    const [open, setOpen] = useState(false);
    const [notes, setNotes] = useState<Note[]>([]);
    const [unread, setUnread] = useState(0);
    const box = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const { tr } = useT();

    const load = () => axiosInstance.get("/school/notifications").then(r => { setNotes(r.data?.data || []); setUnread(r.data?.unread || 0); }).catch(() => undefined);
    useEffect(() => {
        void load();
        const timer = window.setInterval(load, 60000);   // new requests show up within a minute
        return () => window.clearInterval(timer);
    }, []);
    useEffect(() => {
        if (!open) return;
        const close = (event: MouseEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false); };
        document.addEventListener("mousedown", close);
        return () => document.removeEventListener("mousedown", close);
    }, [open]);

    const openNote = async (note: Note) => {
        if (!note.is_read) { await axiosInstance.post(`/school/notifications/${note.id}/read`).catch(() => undefined); void load(); }
        setOpen(false);
        if (note.link) navigate(note.link);
    };
    const readAll = async () => { await axiosInstance.post("/school/notifications/read-all").catch(() => undefined); void load(); };

    return <div className="header-dropdown notification-wrap" ref={box}>
        <button className="icon-button notification-button" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`} onClick={() => { setOpen(!open); if (!open) void load(); }}>
            <Icon name="bell" size={17}/>{unread > 0 && <span className="notification-count">{unread > 9 ? "9+" : unread}</span>}
        </button>
        {open && <div className="control-menu notification-menu">
            <div className="notification-head"><b>{tr("Notifications")}</b>{unread > 0 && <button type="button" onClick={() => void readAll()}>{tr("Mark all as read")}</button>}</div>
            {notes.length ? <ul>{notes.map(n => <li key={n.id}><button type="button" className={n.is_read ? "" : "unread"} onClick={() => void openNote(n)}>
                <b>{n.title}</b><span>{n.message}</span><small>{ago(n.created_at)}</small>
            </button></li>)}</ul> : <p className="notification-empty">{tr("No notifications yet.")}</p>}
        </div>}
    </div>;
}
