import axiosInstance from "../../utils/axios";
/* Small shared helpers of the generic record page (EntityPage). */
import type { Choice } from "../../components/SearchSelect";
import type { Field } from "../../lib/entities";

/** Temporary id prefix of rows created by an import, replaced by a real id on save. */
export const NEW_ID = "__new-";

export const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export const monthLabel = (v: string) => v
    ? new Date(`${v}-01T00:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : "—";

export const norm = (v: string) => v.trim().toLowerCase();

/** Choices of every field, by field key (null when the field is free text). */
export type ChoiceMap = Record<string, Choice[] | null>;

/** Display text of a field value (the choice label for fields that store an id). */
export type LabelFn = (field: Field, value: unknown) => string;

/** Uploads a person's photo (JPEG, PNG or WebP up to 2 MB); the database keeps only its public URL. */
export const uploadPhotoFile = async (file: File): Promise<string> => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) throw new Error("Choose a JPEG, PNG or WebP image up to 2 MB.");
    const body = new FormData();
    body.append("photo", file);
    const response = await axiosInstance.post("/school/uploads/photo", body, { headers: { "Content-Type": "multipart/form-data" } });
    return String(response.data?.data?.url || "");
};
