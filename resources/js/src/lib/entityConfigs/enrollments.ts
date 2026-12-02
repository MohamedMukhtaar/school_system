/* Enrollments menu: Student Enrollments (student_enrollments) and Teacher Classes (teacher_classes). */
import { ACADEMIC_YEAR, collectionApi, isRemote, reloadCollection } from "../schoolData";
import { choice, currentYear, status, unique, year } from "./helpers";
import { PATHS } from "./groups";
import type { EntityConfig } from "./types";
import { createElement } from "react";
import PrintClassList from "../../pages/enrollments/PrintClassList";

export const studentEnrollmentsModule: EntityConfig = {
    key: "enrollments", path: PATHS.studentEnrollments, group: "enrollments", title: "Student Enrollments", singular: "Student Enrollment",
    description: "Read-only class placement history. Use Add Student, Change Class or Promote Class to change it.",
    readOnly: true,
    headerActions: () => createElement(PrintClassList),
    idMode: "auto", idPrefix: "ENR-", idLabel: "Enrollment ID",
    fields: [
        currentYear,
        { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students },
        { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, formChoices: choice.classesInYear, dependsOn: "academicYear", filter: true },
        { key: "rollNo", label: "Roll Number", type: "number", min: 1, placeholder: "e.g. 1" },
        status(["Active", "Promoted", "Transferred", "Graduated"]),
    ],
    extraColumns: db => [{ key: "level", header: "Level", value: row => db.classes.find(schoolClass => schoolClass.id === row.classId)?.level || "—" }],
    validate: (row, db, editingId) => {
        const errors = unique(db, "enrollments", row, editingId, ["studentId", "academicYear"], "This student already has a class for that academic year.");
        const cls = db.classes.find(c => c.id === row.classId);
        const taken = db.enrollments.filter(e => e.id !== editingId && e.classId === row.classId && e.academicYear === row.academicYear && e.status === "Active").length;
        if (cls && row.status === "Active" && taken >= cls.capacity) errors.push(`${cls.name} is full (${cls.capacity} students).`);
        return errors;
    },
    afterSave: (row, db) => {
        // the current-year enrollment decides the student's class
        if (row.academicYear !== ACADEMIC_YEAR) return;
        const student = db.students.find(s => s.id === row.studentId);
        if (isRemote("students")) { void reloadCollection("students"); return; }
        if (student && student.classId !== row.classId) collectionApi("students").update({ ...student, classId: String(row.classId) });
    },
};

export const teacherClassesModule: EntityConfig = {
    key: "subjectClasses", path: PATHS.teacherClasses, group: "enrollments", title: "Teacher Classes", singular: "Teacher Class",
    description: "Which teacher teaches each subject in each class, per academic year.",
    idMode: "auto", idPrefix: "SC-", idLabel: "ID",
    fields: [
        currentYear,
        { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, formChoices: choice.classesInYear, dependsOn: "academicYear", filter: true },
        { key: "subject", label: "Subject", required: true, type: "select", choices: choice.subjects, filter: true },
        { key: "teacherId", label: "Teacher", required: true, type: "select", choices: choice.teachers, formChoices: choice.teacherClasses },
        { key: "periods", label: "Weekly Periods", type: "number", min: 1, max: 10, default: "4", placeholder: "e.g. 4" },
        status(),
    ],
    extraColumns: db => [{ key: "scheduled", header: "Scheduled", align: "center", value: r => db.timetable.filter(s => s.classId === r.classId && s.subject === r.subject).length }],
    validate: (row, db, editingId) => unique(db, "subjectClasses", row, editingId, ["academicYear", "classId", "subject"], "This subject is already assigned for that class and year."),
};

export const formMastersModule: EntityConfig = {
    key: "classFormMasters", path: PATHS.formMasters, group: "enrollments", title: "Form Masters", singular: "Form Master",
    description: "Assign form masters, assistants and coordinators to classes for an academic year.",
    idMode: "auto", idLabel: "Assignment ID",
    fields: [
        currentYear,
        { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, formChoices: choice.classesInYear, dependsOn: "academicYear", filter: true },
        { key: "employeeId", label: "Teacher / Staff", required: true, type: "select", choices: choice.employees },
        { key: "role", label: "Role", required: true, type: "select", options: ["Form Master", "Assistant Form Master", "Coordinator"], default: "Form Master", filter: true },
        { key: "assignedDate", label: "Assigned Date", type: "date" },
        status(),
    ],
    validate: (row, db, editingId) => unique(db, "classFormMasters", row, editingId, ["academicYear", "classId", "employeeId", "role"], "This form-master assignment already exists."),
};

export const classLeadersModule: EntityConfig = {
    key: "classLeaders", path: PATHS.classLeaders, group: "enrollments", title: "Class Leaders", singular: "Class Leader",
    description: "Appoint students to leadership roles in their class and academic year.",
    idMode: "auto", idLabel: "Appointment ID",
    fields: [
        currentYear,
        { key: "classId", label: "Class", required: true, type: "select", choices: choice.classes, formChoices: choice.classesInYear, dependsOn: "academicYear", filter: true },
        { key: "studentId", label: "Student", required: true, type: "select", choices: choice.students, formChoices: choice.studentsInClass, dependsOn: "classId" },
        { key: "role", label: "Role", required: true, type: "select", options: ["Class Leader", "Deputy Leader", "Secretary", "Treasurer", "Other"], default: "Class Leader", filter: true },
        { key: "appointedDate", label: "Appointed Date", type: "date" },
        { key: "endDate", label: "End Date", type: "date" },
        status(["Active", "Inactive", "Completed"]),
        { key: "remarks", label: "Remarks", type: "textarea", full: true },
    ],
    validate: (row, db, editingId) => [
        ...endAfterStart("appointedDate", "endDate", "End date")(row),
        ...unique(db, "classLeaders", row, editingId, ["academicYear", "classId", "studentId", "role"], "This class-leader appointment already exists."),
        ...(db.students.find(student => student.id === row.studentId)?.classId !== row.classId ? ["The selected student is not enrolled in this class."] : []),
    ],
};

export const ENROLLMENT_MODULES = [studentEnrollmentsModule, teacherClassesModule, formMastersModule, classLeadersModule];
