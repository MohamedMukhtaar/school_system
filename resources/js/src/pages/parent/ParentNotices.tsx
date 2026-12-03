import { useMemo, useState } from "react";
import Icon from "../../components/Icon";
import PageHead from "../../components/PageHead";
import { useT } from "../../lib/i18n";
import { formatDate } from "../../lib/schoolData";
import {
    ParentInfo,
    ParentNoticeItem,
    ParentPortalGate,
    titleCase,
    useParentPortalQuery,
} from "./shared";

type NoticesPayload = {
    parent: ParentInfo;
    notices: ParentNoticeItem[];
};

export default function ParentNotices() {
    const { data, loading, error, reload } = useParentPortalQuery<NoticesPayload>("/school/parent/notices");
    const [search, setSearch] = useState("");
    const { tr } = useT();

    const filtered = useMemo(() => {
        const list = data?.notices || [];
        const needle = search.trim().toLowerCase();
        if (!needle) return list;
        return list.filter(
            (notice) =>
                notice.title.toLowerCase().includes(needle) ||
                String(notice.body || "").toLowerCase().includes(needle),
        );
    }, [data, search]);

    if (loading || error || !data) {
        return <ParentPortalGate loading={loading} error={error} onRetry={() => void reload()} label="Loading school notices…" />;
    }

    return (
        <div className="dashboard parent-portal-page">
            <PageHead
                title="School Notices"
                description="Announcements shared with parents and the school community"
                onRefresh={() => void reload()}
            />

            <section className="card">
                <div className="parent-filter-bar">
                    <label className="parent-search-field">
                        <span>{tr("Search Notices")}</span>
                        <div className="parent-search-box">
                            <Icon name="search" size={16} />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={tr("Search notice title or message…")}
                            />
                        </div>
                    </label>
                </div>
                <div className="card-body">
                    {filtered.length ? (
                        <div className="parent-notices">
                            {filtered.map((notice) => (
                                <article key={notice.id} className="parent-notice-item">
                                    <header>
                                        <div>
                                            <h6>{notice.title}</h6>
                                            {notice.audience && (
                                                <span className="badge badge-xs badge-soft-primary">
                                                    {tr(titleCase(notice.audience))}
                                                </span>
                                            )}
                                        </div>
                                        {notice.date && <small>{formatDate(notice.date)}</small>}
                                    </header>
                                    {notice.body && <p>{notice.body}</p>}
                                    {(notice.conclusion || notice.signatory) && (
                                        <footer className="parent-notice-foot">
                                            {notice.conclusion && <span>{notice.conclusion}</span>}
                                            {notice.signatory && <b>— {notice.signatory}</b>}
                                        </footer>
                                    )}
                                </article>
                            ))}
                        </div>
                    ) : (
                        <p className="empty-note">{tr("No matching notices found.")}</p>
                    )}
                </div>
            </section>
        </div>
    );
}
