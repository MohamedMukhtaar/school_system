import { cap, RemoteRow, RemoteStore } from "../remote";
import { day, orNull, text, today, who } from "./convert";

export const notices = new RemoteStore<RemoteRow>({
    resource: "notices",
    toUi: row => ({ id: String(row.id), title: text(row.title), audience: text(row.audience), date: day(row.notice_date), body: text(row.body), conclusion: text(row.conclusion), signatory: text(row.signatory), status: cap(row.status), ...who(row) }),
    toApi: row => ({ title: row.title, audience: orNull(row.audience), notice_date: row.date || today(), body: row.body, conclusion: orNull(row.conclusion), signatory: orNull(row.signatory), status: String(row.status || "Draft").toLowerCase() }),
});
