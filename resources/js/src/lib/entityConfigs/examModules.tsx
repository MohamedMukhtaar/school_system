/* Examinations menu, one page per table:
   Exams (exams + exam_settings), Exam Schedules (exam_schedules) and Certificates (certificates).
   Exam Attendance (exam_attendance), Exam Results (results) and Report Cards (report_cards) have their own pages. */
import { todayIso } from "../schoolData";
import { EXAM_STATUSES, EXAM_TYPES, SCHEDULE_STATUSES } from "../stores/exams";
import { choice, currentTerm, currentYear, endAfterStart, ref, status, year } from "./helpers";
import { PATHS } from "./groups";
import type { EntityConfig } from "./types";
import GenerateScheduleButton from "../../pages/examPlan/GenerateScheduleButton";

export const examsModule: EntityConfig = {
    key: "exams", path: PATHS.exams, group: "exams", title: "Exams", singular: "Exam", description: "Examinations for each academic year and term, with their marks settings.",
    idMode: "auto", idPrefix: "", idLabel: "Exam ID", primary: "name",
    fields: [
        { key: "name", label: "Exam Name", required: true, placeholder: "e.g. Midterm Exam" },
        { key: "type", label: "Exam Type", required: true, type: "select", options: EXAM_TYPES, default: "Midterm", filter: true },
        currentYear,
        currentTerm,
        { key: "startDate", label: "Start Date", required: true, type: "date" },
        { key: "endDate", label: "End Date", required: true, type: "date" },
        { key: "maxMarks", label: "Maximum Marks", type: "number", min: 1, default: "100", placeholder: "e.g. 100" },
        { key: "passMarks", label: "Pass Marks", type: "number", min: 0, default: "50", placeholder: "e.g. 50" },
        { key: "weight", label: "Weight Percent", type: "number", min: 0, max: 100, default: "100", hint: "Share of the term grade", placeholder: "e.g. 40" },
        status(EXAM_STATUSES),
        { key: "description", label: "Description", type: "textarea", full: true, placeholder: "Optional exam scope or notes" },
    ],
    extraColumns: db => [{ key: "marks", header: "Marks Entered", align: "center", value: r => db.results.filter(x => x.examId === r.id).length }],
    validate: row => [
        ...endAfterStart("startDate", "endDate", "End date")(row),
        ...(Number(row.passMarks) > Number(row.maxMarks) ? ["Pass marks cannot exceed maximum marks"] : []),
    ],
    deleteGuard: (rows, db) => {
        const ids = new Set(rows.map(r => r.id));
        const n = db.results.filter(r => ids.has(r.examId)).length;
        return n ? `${n} marks are recorded for this exam. Delete them from Exam Results first.` : null;
    },
};

export const examSchedulesModule: EntityConfig = {
    dateFilter: "date", key: "examSchedules", path: PATHS.examSchedules, group: "exams", title: "Exam Schedules", singular: "Exam Schedule",
    description: "Exam papers by class and subject, with their examination date and time.",
    idMode: "auto", idPrefix: "ES-", idSize: 4, idLabel: "Schedule ID",
    headerActions: () => <GenerateScheduleButton/>,
    fields: [
        { key: "examId", label: "Exam", required: true, type: "select", choices: choice.exams, filter: true },
        { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, filter: true },
        { key: "subject", label: "Subject", required: true, type: "select", choices: choice.subjects },
        { key: "date", label: "Exam Date", required: true, type: "date" },
        { key: "startTime", label: "Start Time", required: true, type: "time", default: "08:00" },
        { key: "endTime", label: "End Time", required: true, type: "time", default: "10:00" },
        status(SCHEDULE_STATUSES),
        { key: "notes", label: "Notes", full: true, list: false, placeholder: "Optional hall or paper notes" },
    ],
    validate: (row, db, editingId) => {
        const errors = endAfterStart("startTime", "endTime", "End time")(row);
        const overlaps = db.examSchedules.filter(s => s.id !== editingId && s.status !== "Cancelled" && s.date === row.date
            && String(s.startTime) < String(row.endTime) && String(row.startTime) < String(s.endTime));
        if (overlaps.some(s => s.classId === row.classId)) errors.push("This class already has a paper at that time.");
        return errors;
    },
};

export const certificatesModule: EntityConfig = {
    dateFilter: "issueDate", key: "certificates", path: PATHS.certificates, group: "exams", title: "Certificates", singular: "Certificate",
    description: "Issue and track graduation, transcript, completion, transfer and character certificates.",
    idMode: "auto", idGenerator: ref("Certificate", "issueDate"), idLabel: "Certificate No", primary: "title",
    fields: [
        { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
        { key: "type", label: "Certificate Type", required: true, type: "select", options: ["Graduation", "Transcript", "Completion", "Transfer", "Character"], filter: true },
        { key: "title", label: "Title", required: true, placeholder: "e.g. Certificate of Completion" },
        year,
        { key: "classId", label: "Class", type: "select", choices: choice.classes, filter: true },
        { key: "issueDate", label: "Issue Date", required: true, type: "date", default: () => todayIso() },
        { key: "gpa", label: "GPA", type: "number", min: 0, placeholder: "e.g. 3.75" },
        { key: "division", label: "Division", placeholder: "e.g. First Division" },
        status(["Issued", "Revoked", "Draft"]),
        { key: "remarks", label: "Remarks", type: "textarea", full: true, placeholder: "Optional remarks" },
    ],
};

export const EXAM_MODULES = [examsModule, examSchedulesModule, certificatesModule];
