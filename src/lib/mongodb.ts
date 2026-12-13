import { MongoClient, type Db } from "mongodb";

export type PunchDoc = { employee: string; date: string; checkIn: string; checkOut: string | null };
/** _id is the WebAuthn credential id. */
export type PasskeyDoc = { _id: string; employee: string; rp: string; key: string; counter: number };
/** _id is the challenge value; removed automatically by a TTL index after expiresAt. */
export type ChallengeDoc = { _id: string; session: string; ceremony: string; origin: string; expiresAt: Date };
export type ReadNoticeDoc = { employee: string; id: string };

// Documents below are owned by the HR dashboard (../hrdashboard/src/lib/db.ts); keep the shapes in sync.
export type EmployeeDoc = {
  _id: string; code: string; prefix: string; firstName: string; lastName: string; nickname: string;
  position: string; branchId: string; startDate: string; salary: number; positionAllowance?: number; /* retired */ diligenceAllowance?: number;
  phone: string; dayOff: number; active: boolean; shiftStart?: string; shiftEnd?: string; pdpaConsent?: { version: string; at: string };
  idCard?: string; bankName?: string; bankAccount?: string;
  department?: string; emergencyName?: string; emergencyPhone?: string; emergencyRelation?: string;
  documents?: EmployeeFileDoc[]; // HR-only files (contract, ID copy, ...)
  passwordHash?: string; mustChangePassword?: boolean;
  photo?: { key: string; name: string; type: string; size: number }; // profile photo in the bucket; the employee or HR can change it
};
export const EMPLOYEE_DOC_KINDS = { contract: "สัญญาจ้าง", idcopy: "สำเนาบัตรประชาชน/ทะเบียนบ้าน", certificate: "วุฒิการศึกษา/ใบรับรอง", other: "อื่นๆ" } as const;
export const RECORD_KINDS = { appraisal: "ประเมินผลงาน", warning: "ใบเตือน", salary: "ปรับเงินเดือน", status: "สถานะ", note: "บันทึกทั่วไป" } as const;
export type RecordKind = keyof typeof RECORD_KINDS;
type FileRefDoc = { key: string; name: string; type: string; size: number };
export type EmployeeFileDoc = { id: string; kind: keyof typeof EMPLOYEE_DOC_KINDS; title: string; file: FileRefDoc; uploadedAt: string; uploadedBy: string };
export type EmployeeRecordDoc = { _id: string; employee: string; kind: RecordKind; date: string; text: string; score?: number; by: string; createdAt: string };
export type AiChatDoc = { _id: string; user: string; title: string; messages: { role: "user" | "assistant"; content: string; at: string }[]; createdAt: string; updatedAt: string };
export type AiReportDoc = { _id: string; kind: "perf" | "payroll"; text: string; provider: string; model: string; createdAt: string; createdBy: string };
export type BranchDoc = { _id: string; name: string; commissionRate: number };
export type LeaveType = "annual" | "sick" | "personal" | "other";
export type DecisionStatus = "pending" | "approved" | "rejected";
export type LeaveDoc = {
  _id: string; employee: string; type: LeaveType; startDate: string; endDate: string; days: number; reason: string;
  status: DecisionStatus; createdAt: string; decidedBy?: string; decidedAt?: string; decisionNote?: string;
  attachment?: { key: string; name: string; type: string; size: number }; // medical certificate etc., stored in the S3/R2 bucket (see lib/storage.ts)
};
export type RequestDoc = {
  _id: string; employee: string; kind: "advance" | "slip" | "certificate" | "punch"; status: DecisionStatus; createdAt: string;
  decidedBy?: string; decidedAt?: string; decisionNote?: string;
  amount?: number; note?: string; month?: string; certKind?: "work" | "salary"; purpose?: string; docBranchId?: string; fixDate?: string; fixIn?: string; fixOut?: string; proof?: { key: string; name: string; type: string; size: number };
};
export type AnnouncementDoc = { _id: string; title: string; body: string; createdBy: string; createdAt: string };
export type PushTokenDoc = { _id: string; employee: string; platform: "ios" | "android"; updatedAt: string };
export type TaskStatus = "todo" | "doing" | "submitted" | "done";
export type TaskDoc = {
  _id: string; title: string; description: string; employee: string; assignedBy: string; priority: "low" | "normal" | "high" | "urgent"; dueDate: string;
  status: TaskStatus; submitNote?: string; submitFiles?: { key: string; name: string; type: string; size: number }[]; submittedAt?: string; reviewNote?: string; completedAt?: string; createdAt: string; updatedAt: string;
};
export type DailyReportDoc = { _id: string; employee: string; date: string; text: string; attachment?: { key: string; name: string; type: string; size: number }; createdAt: string; updatedAt: string };
export type PayslipLine = { label: string; amount: number };
export type PayslipData = {
  sso: number; absentDeduction: number; earnings: PayslipLine[]; deductions: PayslipLine[];
  totalEarnings: number; totalDeductions: number; net: number;
};
export type PayrollAdjustmentDoc = {
  _id: string; month: string; employee: string; commission: number; otherEarnings: number; otherDeductions: number;
  bonus?: number; diligence?: number; tax?: number; absentDays?: number; note: string; updatedBy: string; updatedAt: string;
};
/** A closed month: frozen payslips. _id = YYYY-MM. */
export type PayrollRunDoc = {
  _id: string; closedAt: string; closedBy: string;
  payslips: { employee: string; code: string; name: string; branch: string; absentDays: number; slip: PayslipData }[];
};
/** HR / executive accounts of the dashboard (collection `dashboardUsers`); they can also sign in to the app. */
export type DashboardUserDoc = { _id: string; name: string; role: "hr" | "executive"; passwordHash: string };
export type LoginAttemptDoc = { _id: string; count: number; lockedUntil?: Date; expiresAt: Date };

// Reuse one client per server instance (and across dev hot reloads).
const cache = globalThis as typeof globalThis & { workHrMongo?: Promise<Db> };

async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  const client = new MongoClient(uri, { appName: "work-hr" });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB ?? "workhr");
  await Promise.all([
    db.collection<PunchDoc>("punches").createIndex({ employee: 1, date: -1 }, { unique: true }),
    db.collection<PasskeyDoc>("passkeys").createIndex({ employee: 1, rp: 1 }),
    db.collection<ChallengeDoc>("challenges").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection<ReadNoticeDoc>("readNotices").createIndex({ employee: 1, id: 1 }, { unique: true }),
    db.collection<LoginAttemptDoc>("employeeLoginAttempts").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
  return db;
}

export function mongo() {
  cache.workHrMongo ??= connect().catch((error) => {
    cache.workHrMongo = undefined; // let the next request retry
    throw error;
  });
  return cache.workHrMongo;
}

export async function collections() {
  const db = await mongo();
  return {
    punches: db.collection<PunchDoc>("punches"),
    passkeys: db.collection<PasskeyDoc>("passkeys"),
    challenges: db.collection<ChallengeDoc>("challenges"),
    readNotices: db.collection<ReadNoticeDoc>("readNotices"),
    employees: db.collection<EmployeeDoc>("employees"),
    branches: db.collection<BranchDoc>("branches"),
    leaves: db.collection<LeaveDoc>("leaves"),
    holidays: db.collection<{ _id: string; name: string }>("holidays"), // company holidays, managed in the HR dashboard
    settings: db.collection<{ _id: string; [field: string]: unknown }>("settings"),
    requests: db.collection<RequestDoc>("requests"),
    tasks: db.collection<TaskDoc>("tasks"),
    pushTokens: db.collection<PushTokenDoc>("pushTokens"),
    announcements: db.collection<AnnouncementDoc>("announcements"),
    dailyReports: db.collection<DailyReportDoc>("dailyReports"),
    runs: db.collection<PayrollRunDoc>("payrollRuns"),
    adjustments: db.collection<PayrollAdjustmentDoc>("payrollAdjustments"),
    attempts: db.collection<LoginAttemptDoc>("employeeLoginAttempts"),
    users: db.collection<DashboardUserDoc>("dashboardUsers"),
    employeeRecords: db.collection<EmployeeRecordDoc>("employeeRecords"),
    aiReports: db.collection<AiReportDoc>("aiReports"),
    aiChats: db.collection<AiChatDoc>("aiChats"),
  };
}

/** Duplicate key: a concurrent insert of the same unique key won. */
export const isDuplicateKey = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: unknown }).code === 11000;
