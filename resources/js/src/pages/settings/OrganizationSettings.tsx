import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import { organizationApi, Organization as ApiOrganization } from "../../services/organization";
import { useOptionalOrganization } from "../../contexts/OrganizationContext";
import { apiError } from "../../lib/remote";

/** src: what is shown; upload: a newly chosen image waiting to be sent to the server. */
type Brand = { src: string; file: string; upload?: File };
type BrandColors = { primary: string; secondary: string; sidebar_active_bg: string; sidebar_active_text: string };
const DEFAULT_BRAND_COLORS: BrandColors = { primary: "#ff6b35", secondary: "#172033", sidebar_active_bg: "#fff0e6", sidebar_active_text: "#ff8a61" };
const validBrandColors = (colors: BrandColors) => Object.values(colors).every(value => /^#[0-9A-F]{6}$/.test(value));
type Organization = {
    name: string; phone: string; email: string; founded: string; website: string; country: string;
    facebook: string; tiktok: string; instagram: string; city: string; address: string; postalCode: string;
    lightLogo: Brand; darkLogo: Brand; icon: Brand;
    brandColors: BrandColors;
};

const DEFAULTS: Organization = {
    name: "", phone: "", email: "", founded: "", website: "", country: "",
    facebook: "", tiktok: "", instagram: "", city: "", address: "", postalCode: "",
    lightLogo: { src: "", file: "" }, darkLogo: { src: "", file: "" }, icon: { src: "", file: "" }, brandColors: DEFAULT_BRAND_COLORS,
};

const FIELDS: { key: keyof Organization; label: string; type?: string; required?: boolean; placeholder?: string }[] = [
    { key: "name", label: "Organization Name", required: true },
    { key: "phone", label: "Phone", type: "tel" },
    { key: "email", label: "Email", type: "email" },
    { key: "founded", label: "Founded Date", type: "date" },
    { key: "website", label: "Website", type: "url", placeholder: "https://" },
    { key: "country", label: "Country" },
    { key: "facebook", label: "Facebook URL", type: "url" },
    { key: "tiktok", label: "TikTok URL", type: "url" },
    { key: "instagram", label: "Instagram URL", type: "url" },
    { key: "city", label: "City" },
    { key: "address", label: "Address" },
    { key: "postalCode", label: "Postal Code" },
];

const MAX_IMAGE = 2 * 1024 * 1024; // the server accepts images up to 2 MB

function BrandSlot({ label, value, dark, placeholder, onChange }: { label: string; value: Brand; dark?: boolean; placeholder?: string; onChange: (next: Brand) => void }) {
    const input = useRef<HTMLInputElement>(null);
    const pick = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) return void toast.error("Choose an image file (PNG, JPG or SVG)");
        if (file.size > MAX_IMAGE) return void toast.error("Image must be 2 MB or smaller");
        const reader = new FileReader();
        reader.onload = () => onChange({ src: String(reader.result), file: file.name, upload: file });
        reader.readAsDataURL(file);
    };
    return <div className="brand-slot">
        <span className={`brand-slot-preview ${dark ? "dark" : ""}`}>{value.src ? <img src={value.src} alt={label}/> : <span className="brand-empty"><Icon name="upload" size={18}/>{placeholder}</span>}</span>
        <div className="brand-slot-body">
            <b>{label}</b>
            <div className="brand-slot-row">
                <input readOnly value={value.file} aria-label={`${label} file`} onClick={() => input.current?.click()}/>
                {value.src && <button type="button" className="brand-remove" onClick={() => onChange({ src: "", file: "" })}><Icon name="delete" size={12}/> Remove</button>}
            </div>
            <button type="button" className="brand-upload" onClick={() => input.current?.click()}><Icon name="upload" size={14}/> Upload</button>
            <input ref={input} type="file" accept="image/*" hidden onChange={pick}/>
        </div>
    </div>;
}

const fileName = (url?: string) => (url || "").split("/").pop() || "";
const fromApi = (o: ApiOrganization & Record<string, any>): Organization => ({
    name: o.name || "", phone: o.phone || "", email: o.email || "", founded: (o.founded_date || "").slice(0, 10), website: o.website_url || "", country: o.country || "",
    facebook: o.facebook_url || "", tiktok: o.tiktok_url || "", instagram: o.instagram_url || "", city: o.city || "", address: o.address || "", postalCode: o.postal_code || "",
    lightLogo: { src: o.logo_url || "", file: fileName(o.logo_url) }, darkLogo: { src: o.logo_dark_url || "", file: fileName(o.logo_dark_url) }, icon: { src: o.icon_url || "", file: fileName(o.icon_url) }, brandColors: { ...DEFAULT_BRAND_COLORS, ...(o.brand_colors || {}) },
});
const toApi = (o: Organization) => ({
    name: o.name.trim(), phone: o.phone || null, email: o.email || null, founded_date: o.founded || null, website_url: o.website || null, country: o.country || null,
    facebook_url: o.facebook || null, tiktok_url: o.tiktok || null, instagram_url: o.instagram || null, city: o.city || null, address: o.address || null, postal_code: o.postalCode || null,
});
const comparable = (o: Organization) => JSON.stringify({ ...o, brandColors: undefined, lightLogo: o.lightLogo.src, darkLogo: o.darkLogo.src, icon: o.icon.src });

/** Settings → Organization: school identity, brand images and contact details (saved in the database). */
export default function OrganizationSettings() {
    const context = useOptionalOrganization();
    const [saved, setSaved] = useState<Organization>(DEFAULTS);
    const [draft, setDraft] = useState<Organization>(DEFAULTS);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [colorBusy, setColorBusy] = useState(false);
    const dirty = comparable(draft) !== comparable(saved);
    const set = <K extends keyof Organization>(key: K, value: Organization[K]) => setDraft(current => ({ ...current, [key]: value }));
    const setColor = (key: keyof BrandColors, value: string) => {
        const normalized = value.toUpperCase();
        if (/^#[0-9A-F]{0,6}$/.test(normalized)) setDraft(current => ({ ...current, brandColors: { ...current.brandColors, [key]: normalized } }));
    };
    const colorInput = (key: keyof BrandColors) => /^#[0-9A-F]{6}$/.test(draft.brandColors[key]) ? draft.brandColors[key] : DEFAULT_BRAND_COLORS[key];

    const apply = (profile: ApiOrganization) => {
        const next = profile?.name ? fromApi(profile) : DEFAULTS;
        setSaved(next); setDraft(next);
    };
    useEffect(() => { organizationApi.getProfile().then(apply).catch(error => toast.error(apiError(error))).finally(() => setLoading(false)); }, []);

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (!draft.name.trim()) return void toast.error("Organization name is required");
        if (busy) return;
        setBusy(true);
        try {
            await organizationApi.updateProfile(toApi(draft) as Partial<ApiOrganization>);
            // brand images: upload new ones, remove the ones taken away
            const images: [keyof Pick<Organization, "lightLogo" | "darkLogo" | "icon">, (f: FormData) => Promise<unknown>, () => Promise<unknown>, string][] = [
                ["lightLogo", f => organizationApi.uploadLogo(f), () => organizationApi.removeLogo(), "logo"],
                ["darkLogo", f => organizationApi.uploadDarkLogo(f), () => organizationApi.removeDarkLogo(), "logo"],
                ["icon", f => organizationApi.uploadIcon(f), () => organizationApi.removeIcon(), "icon"],
            ];
            for (const [key, upload, remove, field] of images) {
                const brand = draft[key];
                if (brand.upload) { const form = new FormData(); form.append(field, brand.upload); await upload(form); }
                else if (!brand.src && saved[key].src) await remove();
            }
            const profile = await organizationApi.getProfile();
            apply(profile);
            context?.setOrganization(profile);
            toast.success("Organization profile saved");
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    const saveColors = async () => {
        if (colorBusy) return;
        if (!validBrandColors(draft.brandColors)) return void toast.error("Enter a valid six-digit hex value for each color");
        setColorBusy(true);
        try {
            const profile = await organizationApi.updateProfile({ brand_colors: draft.brandColors });
            const colors = { ...DEFAULT_BRAND_COLORS, ...(profile.brand_colors || draft.brandColors) };
            setSaved(current => ({ ...current, brandColors: colors }));
            setDraft(current => ({ ...current, brandColors: colors }));
            context?.setOrganization(profile);
            toast.success("Brand colors saved");
        } catch (error) { toast.error(apiError(error)); }
        finally { setColorBusy(false); }
    };

    return <form className="set-page clean-form" onSubmit={save}>
        <div className="set-head"><div><h2>Organization Settings</h2><p>Manage school identity and contact information</p></div></div>
        <section className="set-card">
            <h3><Icon name="building" size={18}/> Organization Profile</h3>
            <div className="set-card-body">
                <h4>Brand Images</h4>
                <div className="brand-slots">
                    <BrandSlot label="Light Logo" value={draft.lightLogo} onChange={value => set("lightLogo", value)}/>
                    <BrandSlot label="Dark Logo" value={draft.darkLogo} dark onChange={value => set("darkLogo", value)}/>
                    <BrandSlot label="Icon / Favicon" value={draft.icon} placeholder="App icon" onChange={value => set("icon", value)}/>
                </div>
                <div className="set-grid">
                    {FIELDS.map(field => <label className="field" key={field.key}>
                        <span>{field.label}{field.required && <i> *</i>}</span>
                        <input type={field.type || "text"} required={field.required} placeholder={field.placeholder} value={draft[field.key] as string} onChange={e => set(field.key, e.target.value as never)}/>
                    </label>)}
                </div>
                <section className="organization-brand-colors">
                    <div className="organization-brand-colors-head"><div><b>Brand colors</b><span>Primary, secondary, and sidebar active colors for the app.</span></div><button type="button" className="btn btn-light" onClick={() => void saveColors()} disabled={colorBusy || !validBrandColors(draft.brandColors) || JSON.stringify(draft.brandColors) === JSON.stringify(saved.brandColors)}>{colorBusy ? "Saving…" : "Save colors"}</button></div>
                    <div className="organization-brand-color-grid">{([
                        ["primary", "Primary"], ["secondary", "Secondary"], ["sidebar_active_bg", "Sidebar active bg"], ["sidebar_active_text", "Sidebar active text"],
                    ] as [keyof BrandColors, string][]).map(([key, label]) => <label className="organization-brand-color" key={key}><span>{label}</span><div><input type="color" value={colorInput(key)} onChange={event => setColor(key, event.target.value)} aria-label={`${label} color`}/><input value={draft.brandColors[key]} maxLength={7} onChange={event => setColor(key, event.target.value)} aria-label={`${label} hex value`}/></div></label>)}</div>
                </section>
            </div>
            <div className="set-card-foot">
                {dirty && <button type="button" className="btn btn-light" onClick={() => setDraft(saved)}>Discard</button>}
                <button className="btn btn-primary" disabled={!dirty || busy || loading}>{busy ? "Saving…" : "Save Changes"}</button>
            </div>
        </section>
    </form>;
}
