import { STUDENTS_REPORTS } from "./students";
import { EXAM_ANALYSIS_REPORTS } from "./examAnalysis";
import { EXAM_TRACKING_REPORTS } from "./examTracking";
import { ATTENDANCE_REPORTS } from "./attendance";
import { STAFF_REPORTS } from "./staff";
import { FEES_REPORTS } from "./fees";
import { EXAM_RANKINGS_REPORTS } from "./examRankings";
import { STUDENT_STATEMENT_REPORTS } from "./studentStatement";
import { HR_REPORTS } from "./hr";
import { FINANCIAL_STATEMENTS_REPORTS } from "./financialStatements";
import { ACCOUNTS_REPORTS } from "./accounts";
import { LEDGERS_REPORTS } from "./ledgers";
import { ReportDef } from "../types";

/** Every report, in the order they appear in the Reports Control Center. */
export const REPORTS: ReportDef[] = [
    ...STUDENTS_REPORTS,
    ...EXAM_ANALYSIS_REPORTS,
    ...EXAM_TRACKING_REPORTS,
    ...ATTENDANCE_REPORTS,
    ...STAFF_REPORTS,
    ...FEES_REPORTS,
    ...EXAM_RANKINGS_REPORTS,
    ...STUDENT_STATEMENT_REPORTS,
    ...HR_REPORTS,
    ...FINANCIAL_STATEMENTS_REPORTS,
    ...ACCOUNTS_REPORTS,
    ...LEDGERS_REPORTS,
];
