import "server-only";
import { monthRecords, summarize, todayBangkok } from "./attendance";
import { managerAudit } from "./audit";
import { collections } from "./mongodb";
import { decryptSecret } from "./secrets";

type Me = { id: string; name: string; role: "hr" | "executive" };
type Provider = "anthropic" | "openai" | "gemini";
type IntegrationsLite = { ai?: Partial<Record<Provider, { keyEnc: string; model: string }>>; activeAi?: Provider; aiMonthlyLimit?: number };

const SYSTEM = "คุณเป็นผู้ช่วยฝ่ายบุคคลของร้านยางรถยนต์ ตอบเป็นภาษาไทย กระชับ เป็นข้อๆ อิงเฉพาะตัวเลขที่ให้มา ห้ามเดาข้อมูลที่ไม่มี และบอกชัดเจนว่านี่เป็นข้อเสนอแนะประกอบการตัดสินใจของผู้บริหาร ไม่ใช่ข้อสรุปขั้นสุดท้าย";
const usageId = () => `aiUsage:${new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7)}`;

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  const text = await res.text();
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? "API key ไม่ถูกต้องหรือไม่มีสิทธิ์" : `ผู้ให้บริการ AI ตอบกลับผิดพลาด (${res.status})`);
  return JSON.parse(text);
}

/** Reads the AI key HR/executives saved in the dashboard (settings → integrations); keys stay encrypted at rest and never leave the server. */
async function activeAi() {
  const { settings } = await collections();
  const doc = (await settings.findOne({ _id: "integrations" })) as (IntegrationsLite & { _id: string }) | null;
  const provider = doc?.activeAi && doc.ai?.[doc.activeAi] ? doc.activeAi : (Object.keys(doc?.ai ?? {})[0] as Provider | undefined);
  const entry = provider && doc?.ai?.[provider];
  const apiKey = entry ? decryptSecret(entry.keyEnc) : undefined;
  if (!provider || !entry || !apiKey) return undefined;
  return { provider, apiKey, model: entry.model, limit: doc?.aiMonthlyLimit ?? 100 };
}

async function ask(prompt: string) {
  const cfg = await activeAi();
  if (!cfg) throw new Error("ยังไม่ได้ตั้งค่า API key ของ AI (ผู้บริหารตั้งค่าที่ HR Dashboard › ตั้งค่า › เชื่อมต่อ/API)");
  const { settings } = await collections();
  const used = ((await settings.findOne({ _id: usageId() })) as { calls?: number } | null)?.calls ?? 0;
  if (cfg.limit > 0 && used >= cfg.limit) throw new Error(`ใช้ AI ครบโควตาเดือนนี้แล้ว (${cfg.limit} ครั้ง)`);
  await settings.updateOne({ _id: usageId() }, { $inc: { calls: 1 } } as never, { upsert: true });
  let text: string | undefined;
  if (cfg.provider === "anthropic") {
    const j = await post("https://api.anthropic.com/v1/messages", { "x-api-key": cfg.apiKey, "anthropic-version": "2023-06-01" }, { model: cfg.model, max_tokens: 1500, system: SYSTEM, messages: [{ role: "user", content: prompt }] });
    text = j.content?.find((c: { type: string }) => c.type === "text")?.text;
  } else if (cfg.provider === "openai") {
    const j = await post("https://api.openai.com/v1/chat/completions", { Authorization: `Bearer ${cfg.apiKey}` }, { model: cfg.model, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }] });
    text = j.choices?.[0]?.message?.content;
  } else {
    const j = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, { "x-goog-api-key": cfg.apiKey }, { systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: "user", parts: [{ text: prompt }] }] });
    text = j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  }
  if (!text?.trim()) throw new Error("AI ไม่ได้ส่งข้อความกลับมา");
  return { text: text.trim(), provider: cfg.provider, model: cfg.model };
}

const reportId = (id: string, month: string) => `perf:${id}:${month}`;

export async function savedPerfReport(id: string, month: string) {
  const { aiReports } = await collections();
  const r = await aiReports.findOne({ _id: reportId(id, month) });
  return { configured: Boolean(await activeAi()), report: r ? { text: r.text, provider: r.provider, model: r.model, createdAt: r.createdAt } : null };
}

/** Builds the same employee-code-only facts as the dashboard (no name leaves the server), asks the AI and saves the report. Returns an error or "". */
export async function generatePerfReportAs(me: Me, id: string, month: string): Promise<string> {
  if (!/^\d{4}-\d{2}$/.test(month)) return "เดือนไม่ถูกต้อง";
  const { employees, punches, leaves, holidays, tasks, dailyReports, employeeRecords, aiReports, settings } = await collections();
  const e = await employees.findOne({ _id: id }, { projection: { passwordHash: 0, idCard: 0, bankAccount: 0, bankName: 0, documents: 0 } });
  if (!e) return "ไม่พบพนักงาน";
  const today = todayBangkok();
  const first = `${month}-01`, last = `${month}-31`;
  const [punchRows, leaveRows, holidayRows, work, t, reports, recs] = await Promise.all([
    punches.find({ employee: id, date: { $gte: first, $lte: last } }).toArray(),
    leaves.find({ employee: id, status: "approved", startDate: { $lte: last }, endDate: { $gte: first } }).toArray(),
    holidays.find({ _id: { $gte: first, $lte: last } }).toArray(),
    settings.findOne({ _id: "work" }),
    tasks.find({ employee: id, dueDate: { $gte: first, $lte: last } }).toArray(),
    dailyReports.countDocuments({ employee: id, date: { $gte: first, $lte: last } }),
    employeeRecords.find({ employee: id, kind: { $in: ["appraisal", "warning"] } }).sort({ date: -1 }).limit(5).toArray(),
  ]);
  const shiftStart = e.shiftStart ?? (typeof work?.shiftStart === "string" ? work.shiftStart : "08:30");
  const s = summarize(monthRecords(e, month, today, punchRows, leaveRows, new Set(holidayRows.map((h) => h._id)), shiftStart));
  const done = t.filter((x) => x.status === "done").length;
  const overdue = t.filter((x) => x.status !== "done" && x.dueDate < today).length;
  const prompt = [
    `พนักงานรหัส ${e.code} ตำแหน่ง ${e.position} เริ่มงาน ${e.startDate} · เดือน ${month}`,
    `การลงเวลา: ทำงาน ${s.worked} วัน (สาย ${s.late} ครั้ง รวม ${s.lateMinutes} นาที), ขาด ${s.absent} วัน, ลา ${s.leave} วัน`,
    `งานที่ได้รับมอบหมายที่กำหนดส่งในเดือนนี้: ${t.length} งาน เสร็จ ${done}, เกินกำหนดยังไม่เสร็จ ${overdue}`,
    `รายงานประจำวันที่ส่ง: ${reports} ฉบับ`,
    recs.length ? `ประวัติล่าสุด: ${recs.map((r) => `${r.date} ${r.kind === "appraisal" ? `ประเมิน ${r.score}/5` : "ใบเตือน"} - ${r.text}`).join(" | ")}` : "ประวัติประเมิน/ใบเตือน: ไม่มี",
    "",
    "วิเคราะห์ผลงานของพนักงานคนนี้ในเดือนนี้: 1) จุดเด่น 2) จุดที่ควรปรับปรุง 3) ข้อเสนอแนะการพัฒนา 4) ข้อมูลประกอบการพิจารณาโบนัส (ให้ความเห็นระดับ สูง/กลาง/ต่ำ พร้อมเหตุผลจากตัวเลข) ตอบไม่เกิน 250 คำ",
  ].join("\n");
  try {
    const r = await ask(prompt);
    await aiReports.replaceOne({ _id: reportId(id, month) }, { kind: "perf", text: r.text, provider: r.provider, model: r.model, createdAt: new Date().toISOString(), createdBy: me.id }, { upsert: true });
    await managerAudit(me, "ai.report", reportId(id, month), `${r.provider}/${r.model} · แอปมือถือ`);
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : "เรียกใช้ AI ไม่สำเร็จ ลองอีกครั้งภายหลัง";
  }
}
