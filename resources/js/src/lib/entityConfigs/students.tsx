/* Students menu: Students, Parents, Addresses (tables students, responsibles, addresses). */
import { ACADEMIC_YEAR, collectionApi, DISTRICTS, isRemote, Rec, reloadCollection, todayIso } from "../schoolData";
import { addressLabel, choice, count, genders, ref, status } from "./helpers";
import { PATHS } from "./groups";
import type { EntityConfig } from "./types";

export const studentsModule: EntityConfig = {
    dateFilter: "admissionDate", key: "students", path: PATHS.students, group: "students", title: "Students", singular: "Student",
    description: "Manage student profiles, enrollment, guardians and class placement.",
    idMode: "auto", idPrefix: "STU-2026-", idGenerator: ref("Student", "admissionDate"), idLabel: "A. No", person: { nameKey: "name" }, hasDetails: true,
    tableOrder: ["name", "phone", "gender", "classId", "admissionType", "hasDisability", "studentCategory", "admissionDate"],
    fields: [
        { key: "name", label: "Full Name", tableLabel: "Name", required: true, aliases: ["student name", "name"] },
        { key: "phone", label: "Phone", aliases: ["phone", "mobile"] },
        { key: "gender", label: "Gender", required: true, type: "select", options: genders, filter: true },
        { key: "dob", label: "Date of Birth", tableLabel: "DOB", type: "date", list: false, aliases: ["dob", "birth date"] },
        { key: "pob", label: "Place of Birth", tableLabel: "POB", list: false, placeholder: "e.g. Hargeisa", aliases: ["pob", "birth place"] },
        { key: "bloodGroup", label: "Blood Group", list: false, placeholder: "e.g. O+" },
        { key: "parentMode", label: "Parent Type", required: true, type: "select", options: ["Existing Parent", "New Parent"], default: "Existing Parent", filter: false, list: false, import: false },
        { key: "parentId", label: "Parent", required: true, type: "select", choices: choice.parents, filter: false, list: false, visibleWhen: values => values.parentMode === "Existing Parent", aliases: ["parent", "guardian"] },
        { key: "newParentName", label: "New Parent Name", required: true, list: false, import: false, visibleWhen: values => values.parentMode === "New Parent" },
        { key: "newParentPhone", label: "New Parent Phone", required: true, list: false, import: false, visibleWhen: values => values.parentMode === "New Parent" },
        { key: "newParentAltPhone", label: "Alternative Phone", list: false, import: false, visibleWhen: values => values.parentMode === "New Parent" },
        { key: "addressMode", label: "Address Type", required: true, type: "select", options: ["Existing Address", "New Address"], default: "Existing Address", filter: false, list: false, import: false },
        { key: "addressId", label: "Address", required: true, type: "select", choices: choice.addresses, filter: false, list: false, visibleWhen: values => values.addressMode === "Existing Address", aliases: ["address"] },
        { key: "newAddressDistrict", label: "New Address District", required: true, type: "select", options: DISTRICTS, list: false, import: false, visibleWhen: values => values.addressMode === "New Address" },
        { key: "newAddressVillage", label: "New Address Village", required: true, list: false, import: false, placeholder: "e.g. Axmed Dhagah", visibleWhen: values => values.addressMode === "New Address" },
        { key: "newAddressArea", label: "New Address Area", required: true, list: false, import: false, placeholder: "e.g. Wardhiigley", visibleWhen: values => values.addressMode === "New Address" },
        { key: "admissionDate", label: "Admission Date", tableLabel: "A. Date", type: "date", default: () => todayIso() },
        { key: "admissionType", label: "Admission Type", required: true, type: "select", options: ["New", "Transfer"], default: "New", filter: true, aliases: ["admission type", "student type", "new or transfer"] },
        { key: "previousSchool", label: "Previous School", list: false, placeholder: "e.g. Al-Nour School", visibleWhen: values => values.admissionType === "Transfer", aliases: ["previous school", "former school", "school from"] },
        { key: "hasDisability", label: "Has Disability", required: true, type: "select", options: ["No", "Yes"], default: "No", filter: true, aliases: ["disability", "has disability", "special needs"] },
        { key: "disabilityDetails", label: "Disability Type", type: "select", options: ["Physical", "Visual", "Hearing", "Speech & Language", "Intellectual", "Learning", "Psychosocial", "Multiple", "Other"], list: false, visibleWhen: values => values.hasDisability === "Yes", aliases: ["disability type", "disability details", "special needs type"] },
        { key: "studentCategory", label: "Student Category", required: true, type: "select", options: ["Regular", "Refugee"], default: "Regular", filter: true, aliases: ["student category", "refugee status", "refugee"] },
        { key: "motherName", label: "Mother Name", tableLabel: "M. Name", list: false },
        { key: "motherPhone", label: "Mother Phone", tableLabel: "M. Phone", list: false },
        { key: "busFee", label: "Bus Fee", type: "money", min: 0, default: "0", feature: "school.uses_bus", list: false },
        { key: "level", label: "Level", required: true, type: "select", choices: choice.levels, filter: true, list: false, aliases: ["level", "grade"] },
        { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, dependsOn: "level", formChoices: (db, values) => choice.classes(db).filter(option => {
            const schoolClass = db.classes.find(item => item.id === option.value);
            return schoolClass?.level === values.level;
        }), filter: true, aliases: ["class name", "class code"] },
        status(["Active", "Inactive", "Graduated", "Transferred", "Dropped"]),
    ],
    // the class must be in the chosen level; guardian name and address text are kept for reports
    validate: (row, db) => {
        const cls = db.classes.find(c => c.id === row.classId);
        if (cls && row.level && cls.level !== row.level) return [`${cls.name} is not in ${row.level}. Choose a ${row.level} class.`];
        const parent = db.parents.find(p => p.id === row.parentId);
        if (parent) { row.guardian = String(parent.name); row.guardianPhone = String(parent.phone); }
        const address = db.addresses.find(a => a.id === row.addressId);
        if (address) row.address = addressLabel(address);
        if (row.admissionType === "Transfer" && !String(row.previousSchool || "").trim()) return ["Previous School is required for a transfer student."];
        if (row.hasDisability === "Yes" && !String(row.disabilityDetails || "").trim()) return ["Select a disability type, or select No."];
        return [];
    },
    afterSave: (row, db) => {
        // database: the server keeps the enrollment in step with the student's class
        if (isRemote("enrollments")) { void reloadCollection("enrollments"); return; }
        const existing = db.enrollments.find(e => e.studentId === row.id && e.academicYear === ACADEMIC_YEAR);
        const api = collectionApi("enrollments");
        if (existing) {
            if (existing.classId !== row.classId || existing.status !== row.status) api.update({ ...existing, classId: String(row.classId), status: String(row.status) });
        } else {
            const rollNo = db.enrollments.filter(e => e.classId === row.classId && e.academicYear === ACADEMIC_YEAR).length + 1;
            api.add({ id: `ENR-${String(row.id).slice(-3)}-${Date.now().toString(36).slice(-3)}`, academicYear: ACADEMIC_YEAR, studentId: row.id, classId: String(row.classId), rollNo, status: String(row.status) });
        }
    },
    deleteNote: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        const n = db.results.filter(r => ids.has(r.studentId)).length;
        return n ? `${n} exam marks and their attendance records will also be removed.` : "";
    },
    afterDelete: (ids, db) => {
        if (isRemote("results")) return;   // the database keeps a deleted student's history
        collectionApi("results").replaceAll(db.results.filter(r => !ids.has(r.studentId)));
        collectionApi("attendance").replaceAll(db.attendance.filter(r => !ids.has(r.studentId)));
        collectionApi("enrollments").replaceAll(db.enrollments.filter(r => !ids.has(String(r.studentId))));
    },
};

export const parentsModule: EntityConfig = {
    key: "parents", path: PATHS.parents, group: "students", title: "Parents", singular: "Parent", description: "Parents and guardians; brothers and sisters share one parent.",
    idMode: "auto", idPrefix: "PAR-", idSize: 4, idLabel: "Parent ID", primary: "name",
    fields: [
        { key: "name", label: "Parent Name", required: true },
        { key: "phone", label: "Phone", required: true },
        { key: "altPhone", label: "Alternative Phone" },
        { key: "state", label: "State", type: "select", options: ["Active", "Inactive"], default: "Active" },
    ],
    extraColumns: db => [{ key: "children", header: "Children", value: r => db.students.filter(s => s.parentId === r.id && s.status === "Active").map(s => s.name).join(", ") || "—" }],
    validate: (row, db, editingId) => {
        const phone = String(row.phone).replace(/\D/g, "").slice(-9);
        return db.parents.some(p => p.id !== editingId && String(p.phone).replace(/\D/g, "").slice(-9) === phone) ? ["Another parent already has this phone number."] : [];
    },
    deleteGuard: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        const n = db.students.filter(s => ids.has(String(s.parentId))).length;
        return n ? `${count(n, "student is", "students are")} linked to this parent. Choose another parent for them first.` : null;
    },
};

export const addressesModule: EntityConfig = {
    key: "addresses", path: PATHS.addresses, group: "students", title: "Addresses", singular: "Address", description: "Home locations by district, village and area.",
    idMode: "auto", idPrefix: "ADR-", idSize: 4, idLabel: "Address ID",
    fields: [
        { key: "district", label: "District", required: true, type: "select", options: DISTRICTS, filter: true },
        { key: "village", label: "Village", required: true, placeholder: "e.g. KPP" },
        { key: "area", label: "Area", required: true, placeholder: "e.g. Hodan" },
    ],
    extraColumns: db => [{ key: "students", header: "Students", align: "center", value: r => db.students.filter(s => s.addressId === r.id && s.status === "Active").length }],
    validate: (row, db, editingId) => {
        const key = (a: Rec) => [a.district, a.village, a.area].join("|").toLowerCase();
        return db.addresses.some(a => a.id !== editingId && key(a) === key(row)) ? ["This address already exists."] : [];
    },
    deleteGuard: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        const n = db.students.filter(s => ids.has(String(s.addressId))).length;
        return n ? `${count(n, "student lives", "students live")} at this address. Choose another address for them first.` : null;
    },
};

export const STUDENT_MODULES = [studentsModule, parentsModule, addressesModule];
