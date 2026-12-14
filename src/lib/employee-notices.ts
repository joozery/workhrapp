import "server-only";
import { collections } from "./mongodb";
import { alertNotices } from "./employee-alerts";
import type { EmployeeActivity, EmployeeNotice } from "./employee-activity-types";

/** Notices shown in the bell: decided leaves/requests, announcements, punches. Shared by the web route and API v1. */
export async function noticesFor(employee: string, punches: EmployeeActivity["punches"]) {
  const { leaves, requests, announcements, tasks } = await collections();
  const news = await announcements.find({}).sort({ createdAt: -1 }).limit(10).toArray();
  const [decidedLeaves, decidedRequests] = await Promise.all([
    leaves.find({ employee, status: { $ne: "pending" } }).sort({ decidedAt: -1 }).limit(30).toArray(),
    requests.find({ employee, status: { $ne: "pending" } }).sort({ decidedAt: -1 }).limit(30).toArray(),
  ]);
  const REQUEST_TITLE = { advance: "คำขอเบิกเงินล่วงหน้า", slip: "คำขอสลิปย้อนหลัง", certificate: "คำขอหนังสือรับรอง", punch: "คำขอแก้ไขเวลาลงเวลา" } as const;
  const verdict = (status: string) => (status === "approved" ? "ได้รับอนุมัติ" : "ไม่ได้รับอนุมัติ");
  const notices: Omit<EmployeeNotice, "read">[] = [
    ...decidedLeaves.map(leave => ({
      id: `lv-${leave._id}-${leave.status}`,
      title: `ใบลา${verdict(leave.status)}`,
      timestamp: leave.decidedAt ?? leave.createdAt,
      href: "/requests?tab=leave",
    })),
    ...decidedRequests.map(request => ({
      id: `rq-${request._id}-${request.status}`,
      title: `${REQUEST_TITLE[request.kind]}${verdict(request.status)}`,
      timestamp: request.decidedAt ?? request.createdAt,
      href: request.kind === "advance" ? "/requests?tab=advance" : request.kind === "punch" ? "/requests?tab=fix" : request.kind === "certificate" ? "/documents?tab=certificate" : "/documents",
    })),
  ];

  const assigned = await tasks.find({ employee }).sort({ createdAt: -1 }).limit(20).toArray();
  for (const k of assigned) notices.push({ id: `tk-${k._id}`, title: `มีงานใหม่: ${k.title} · ส่งภายใน ${k.dueDate}`, timestamp: k.createdAt, href: "/tasks" });

  for (const a of news) notices.push({ id: `an-${a._id}`, title: `ข่าวสาร: ${a.title}`, body: a.body, timestamp: a.createdAt, href: `/news/${a._id}` });

  for (const punch of punches) {
    notices.push({ id: `in-${punch.date}`, title: "บันทึกเวลาเข้างานแล้ว", timestamp: punch.checkIn, href: "/attendance" });
    if (punch.checkOut) {
      notices.push({ id: `out-${punch.date}`, title: "บันทึกเวลาออกงานแล้ว", timestamp: punch.checkOut, href: "/attendance" });
    }
  }

  notices.push(...(await alertNotices(employee).catch(() => [])));

  const { readNotices } = await collections();
  const read = new Set((await readNotices.find({ employee }).toArray()).map(row => row.id));
  return notices.toSorted((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map(notice => ({ ...notice, read: read.has(notice.id) }));
}
