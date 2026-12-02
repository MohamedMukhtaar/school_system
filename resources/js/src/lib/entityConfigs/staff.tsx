/* Teachers & Staff menu: Teachers and Staff (table staff, split by staff_type). */
import { collectionApi, isRemote, reloadCollection, todayIso } from "../schoolData";
import { choice, genders, ref, status } from "./helpers";
import { PATHS } from "./groups";
import type { EntityConfig } from "./types";

export const teachersModule: EntityConfig = {
    dateFilter: "joinDate", key: "teachers", path: PATHS.teachers, group: "staff", title: "Teachers", singular: "Teacher",
    description: "Teaching staff, their subjects and weekly workload.",
    idMode: "auto", idPrefix: "TCH-", idGenerator: ref("Employee", "joinDate"), idLabel: "E. ID", person: { nameKey: "name" }, hasDetails: true,
    tableOrder: ["name", "phone", "email", "dob", "subject", "joinDate", "salary"],
    fields: [
        { key: "name", label: "Full Name", tableLabel: "Name", required: true, aliases: ["teacher name", "name"] },
        { key: "gender", label: "Gender", required: true, type: "select", options: genders, list: false },
        { key: "dob", label: "Date of Birth", tableLabel: "DOB", type: "date" },
        { key: "pob", label: "POB", list: false },
        { key: "addressId", label: "Address", type: "select", choices: choice.addresses, filter: false, list: false },
        { key: "subject", label: "Primary Subject", tableLabel: "P. Subject", required: true, type: "select", choices: choice.subjects, filter: true, aliases: ["subject"] },
        { key: "qualification", label: "Qualification", list: false, placeholder: "e.g. B.Ed Mathematics" },
        { key: "phone", label: "Phone Number", tableLabel: "Phone", required: true, aliases: ["phone", "mobile"] },
        { key: "email", label: "Email Address", tableLabel: "Email", required: true, type: "email" },
        { key: "joinDate", label: "Joining Date", tableLabel: "R. Date", type: "date", default: () => todayIso() },
        { key: "salary", label: "Monthly Salary", tableLabel: "Salary", type: "money", min: 0, default: "0" },
        { key: "maxPeriods", label: "Max Periods / Week", type: "number", min: 1, max: 40, default: "28", list: false, placeholder: "e.g. 24" },
        status(),
    ],
    deleteNote: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        const n = db.timetable.filter(s => ids.has(s.teacherId)).length;
        return n ? `${n} timetable periods will become unassigned.` : "";
    },
    afterDelete: (ids, db) => {
        if (isRemote("timetable")) void reloadCollection("timetable");
        else collectionApi("timetable").replaceAll(db.timetable.filter(s => !ids.has(s.teacherId)));
    },
};

export const staffModule: EntityConfig = {
    dateFilter: "joinDate", key: "staff", path: PATHS.staff, group: "staff", title: "Staff", singular: "Staff Member", description: "Administrative and support staff records.",
    idMode: "auto", idPrefix: "STF-", idGenerator: ref("Employee", "joinDate"), idLabel: "Employee ID", person: { nameKey: "name", subKey: "designation" },
    fields: [
        { key: "name", label: "Full Name", required: true },
        { key: "gender", label: "Gender", required: true, type: "select", options: genders },
        { key: "dob", label: "Date of Birth", type: "date" },
        { key: "addressId", label: "Address", type: "select", choices: choice.addresses, filter: false },
        { key: "designation", label: "Designation", required: true, placeholder: "e.g. Accountant" },
        { key: "phone", label: "Phone Number", required: true },
        { key: "email", label: "Email Address", required: true, type: "email", list: false },
        { key: "joinDate", label: "Joining Date", type: "date", default: () => todayIso() },
        { key: "salary", label: "Monthly Salary", type: "money", min: 0 },
        status(),
    ],
};

export const STAFF_MODULES = [teachersModule, staffModule];
