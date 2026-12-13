import "server-only";
import { monthRecords, summarize, todayBangkok } from "./attendance";
import { managerAudit } from "./audit";
import { canSeePay } from "./current-manager";
import { getPayroll } from "./manager-payroll";
import { pendingCounts, SAFE } from "./manager-data";
import { collections } from "./mongodb";
import { decryptSecret, encryptSecret, maskSecret } from "./secrets";

type Me = { id: string; name: string; role: "hr" | "executive" };
type Provider = "anthropic" | "openai" | "gemini";
type IntegrationsLite = { ai?: Partial<Record<Provider, { keyEnc: string; mask?: string; model: string }>>; activeAi?: Provider; aiMonthlyLimit?: number };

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

async function ask(prompt: string, system: string = SYSTEM) {
  const cfg = await activeAi();
  if (!cfg) throw new Error("ยังไม่ได้ตั้งค่า API key ของ AI (ผู้บริหารตั้งค่าที่ HR Dashboard › ตั้งค่า › เชื่อมต่อ/API)");
  const { settings } = await collections();
  const used = ((await settings.findOne({ _id: usageId() })) as { calls?: number } | null)?.calls ?? 0;
  if (cfg.limit > 0 && used >= cfg.limit) throw new Error(`ใช้ AI ครบโควตาเดือนนี้แล้ว (${cfg.limit} ครั้ง)`);
  await settings.updateOne({ _id: usageId() }, { $inc: { calls: 1 } } as never, { upsert: true });
  let text: string | undefined;
  if (cfg.provider === "anthropic") {
    const j = await post("https://api.anthropic.com/v1/messages", { "x-api-key": cfg.apiKey, "anthropic-version": "2023-06-01" }, { model: cfg.model, max_tokens: 1500, system, messages: [{ role: "user", content: prompt }] });
    text = j.content?.find((c: { type: string }) => c.type === "text")?.text;
  } else if (cfg.provider === "openai") {
    const j = await post("https://api.openai.com/v1/chat/completions", { Authorization: `Bearer ${cfg.apiKey}` }, { model: cfg.model, messages: [{ role: "system", content: system }, { role: "user", content: prompt }] });
    text = j.choices?.[0]?.message?.content;
  } else {
    const j = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, { "x-goog-api-key": cfg.apiKey }, { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: prompt }] }] });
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

const prevMonth = (m: string) => { const [y, mo] = m.split("-").map(Number); const d = new Date(Date.UTC(y, mo - 2, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };

export async function savedPayrollReport(month: string) {
  const { aiReports } = await collections();
  const r = await aiReports.findOne({ _id: `payroll:${month}` });
  return { configured: Boolean(await activeAi()), report: r ? { text: r.text, provider: r.provider, model: r.model, createdAt: r.createdAt } : null };
}

/** Payroll month vs. the previous one; anomalies are computed here and the AI only narrates them. Returns an error or "". */
export async function generatePayrollReportAs(me: Me, month: string): Promise<string> {
  if (!/^\d{4}-\d{2}$/.test(month)) return "เดือนไม่ถูกต้อง";
  const [cur, prev] = await Promise.all([getPayroll(month), getPayroll(prevMonth(month))]);
  if (cur.rows.length === 0) return "ไม่มีข้อมูลเงินเดือนในงวดนี้";
  const prevNet = new Map(prev.rows.map((r) => [r.code, r.slip.net]));
  const sum = (rows: typeof cur.rows, f: (r: (typeof cur.rows)[number]) => number) => Math.round(rows.reduce((a, r) => a + f(r), 0));
  const anomalies: string[] = [];
  for (const r of cur.rows) {
    const before = prevNet.get(r.code);
    if (before && before > 0 && Math.abs(r.slip.net - before) / before > 0.2) anomalies.push(`${r.code}: สุทธิ ${Math.round(before)} → ${Math.round(r.slip.net)} (${(((r.slip.net - before) / before) * 100).toFixed(0)}%)`);
    if (r.absentDays >= 3) anomalies.push(`${r.code}: ขาดงาน ${r.absentDays} วัน`);
    if (r.slip.net <= 0) anomalies.push(`${r.code}: ยอดสุทธิไม่เป็นบวก (${Math.round(r.slip.net)})`);
  }
  const lines = [
    `งวดเงินเดือน ${month} (${cur.closed ? "ปิดงวดแล้ว" : "ยังไม่ปิดงวด"}) พนักงาน ${cur.rows.length} คน`,
    `รวมรายได้ ${sum(cur.rows, (r) => r.slip.totalEarnings)} บาท, รวมรายการหัก ${sum(cur.rows, (r) => r.slip.totalDeductions)} บาท, จ่ายสุทธิรวม ${sum(cur.rows, (r) => r.slip.net)} บาท`,
    prev.rows.length ? `เดือนก่อน (${prevMonth(month)}): พนักงาน ${prev.rows.length} คน จ่ายสุทธิรวม ${sum(prev.rows, (r) => r.slip.net)} บาท` : "ไม่มีข้อมูลเดือนก่อนให้เปรียบเทียบ",
    `ประกันสังคมรวม ${sum(cur.rows, (r) => r.slip.sso)} บาท, เบิกล่วงหน้าหักรวม ${sum(cur.rows, (r) => r.slip.deductions.find((d) => d.label.startsWith("หักเบิก"))?.amount ?? 0)} บาท`,
    "ตารางรายคน (รหัส | เงินเดือน | สุทธิ | ขาด วัน):",
    ...cur.rows.map((r) => `${r.code} | ${Math.round(r.slip.earnings[0].amount)} | ${Math.round(r.slip.net)} | ${r.absentDays}`),
    `ความผิดปกติที่ระบบตรวจพบ: ${anomalies.length ? anomalies.join("; ") : "ไม่พบ"}`,
  ];
  const prompt = `${lines.join("\n")}\n\nสรุปสำหรับผู้บริหาร: 1) ภาพรวมต้นทุนเงินเดือนและการเปลี่ยนแปลงจากเดือนก่อน 2) ความผิดปกติที่ควรตรวจก่อนปิดงวด (อธิบายเหตุผลที่เป็นไปได้ แต่ระบุว่าเป็นข้อสันนิษฐาน) 3) ข้อเสนอแนะ ตอบไม่เกิน 300 คำ`;
  try {
    const r = await ask(prompt);
    const { aiReports } = await collections();
    await aiReports.replaceOne({ _id: `payroll:${month}` }, { kind: "payroll", text: r.text, provider: r.provider, model: r.model, createdAt: new Date().toISOString(), createdBy: me.id }, { upsert: true });
    await managerAudit(me, "ai.report", `payroll:${month}`, `${r.provider}/${r.model} · แอปมือถือ`);
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : "เรียกใช้ AI ไม่สำเร็จ ลองอีกครั้งภายหลัง";
  }
}

// ---- AI provider settings (executives only; keys are stored encrypted, only masks are ever returned) ----
const PROVIDERS: Record<Provider, { label: string; defaultModel: string }> = {
  anthropic: { label: "Anthropic (Claude)", defaultModel: "claude-sonnet-5-5" },
  openai: { label: "OpenAI", defaultModel: "gpt-4o-mini" },
  gemini: { label: "Google Gemini", defaultModel: "gemini-3.8-flash" },
};
const isProvider = (v: unknown): v is Provider => typeof v === "string" && v in PROVIDERS;

export async function aiSettings() {
  const { settings } = await collections();
  const doc = (await settings.findOne({ _id: "integrations" })) as IntegrationsLite | null;
  const used = ((await settings.findOne({ _id: usageId() })) as { calls?: number } | null)?.calls ?? 0;
  return {
    active: doc?.activeAi ?? null, limit: doc?.aiMonthlyLimit ?? 100, used,
    providers: (Object.keys(PROVIDERS) as Provider[]).map((p) => ({ id: p, label: PROVIDERS[p].label, defaultModel: PROVIDERS[p].defaultModel, configured: Boolean(doc?.ai?.[p]), mask: doc?.ai?.[p]?.mask ?? "", model: doc?.ai?.[p]?.model ?? "" })),
  };
}

export async function saveAiProviderAs(me: Me, provider: string, apiKey: string, model: string): Promise<string> {
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  if (!isProvider(provider)) return "ผู้ให้บริการไม่ถูกต้อง";
  const key = apiKey.trim();
  if (key.length < 20 || key.length > 400 || /\s/.test(key)) return "API key ไม่ถูกต้อง";
  const m = (model.trim() || PROVIDERS[provider].defaultModel).slice(0, 80);
  if (!/^[\w.:\-/]+$/.test(m)) return "ชื่อโมเดลไม่ถูกต้อง";
  try {
    if (provider === "anthropic") await post("https://api.anthropic.com/v1/messages", { "x-api-key": key, "anthropic-version": "2023-06-01" }, { model: m, max_tokens: 20, messages: [{ role: "user", content: "ตอบว่า OK" }] });
    else if (provider === "openai") await post("https://api.openai.com/v1/chat/completions", { Authorization: `Bearer ${key}` }, { model: m, messages: [{ role: "user", content: "ตอบว่า OK" }] });
    else await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, { "x-goog-api-key": key }, { contents: [{ role: "user", parts: [{ text: "ตอบว่า OK" }] }] });
  } catch (error) { return error instanceof Error ? error.message : "เชื่อมต่อผู้ให้บริการไม่สำเร็จ"; }
  const { settings } = await collections();
  const doc = (await settings.findOne({ _id: "integrations" })) as IntegrationsLite | null;
  await settings.updateOne({ _id: "integrations" }, { $set: { [`ai.${provider}`]: { keyEnc: encryptSecret(key), mask: maskSecret(key), model: m, updatedAt: new Date().toISOString() }, ...(doc?.activeAi ? {} : { activeAi: provider }) } }, { upsert: true });
  await managerAudit(me, "integration.save", `ai:${provider}`, `${m} · แอปมือถือ`);
  return "";
}

export async function removeAiProviderAs(me: Me, provider: string): Promise<string> {
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  if (!isProvider(provider)) return "ผู้ให้บริการไม่ถูกต้อง";
  const { settings } = await collections();
  await settings.updateOne({ _id: "integrations" }, { $unset: { [`ai.${provider}`]: "" } });
  const doc = (await settings.findOne({ _id: "integrations" })) as IntegrationsLite | null;
  if (doc?.activeAi === provider) await settings.updateOne({ _id: "integrations" }, { $unset: { activeAi: "" } });
  await managerAudit(me, "integration.remove", `ai:${provider}`, "แอปมือถือ");
  return "";
}

export async function setAiOptionsAs(me: Me, active: string, limit: number): Promise<string> {
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  if (!isProvider(active)) return "ผู้ให้บริการไม่ถูกต้อง";
  if (!Number.isInteger(limit) || limit < 0 || limit > 100000) return "โควตาต้องเป็นจำนวนเต็ม 0-100000 (0 = ไม่จำกัด)";
  const { settings } = await collections();
  const doc = (await settings.findOne({ _id: "integrations" })) as IntegrationsLite | null;
  if (!doc?.ai?.[active]) return "ยังไม่ได้ตั้งค่า API key ของผู้ให้บริการนี้";
  await settings.updateOne({ _id: "integrations" }, { $set: { activeAi: active, aiMonthlyLimit: limit } });
  await managerAudit(me, "integration.save", "ai:options", `${active} · ${limit}/เดือน · แอปมือถือ`);
  return "";
}

// ---- Chat about employee data -------------------------------------------------------------------------------------
const CHAT_SYSTEM = "คุณเป็นผู้ช่วยฝ่ายบุคคลของร้านยางรถยนต์ ตอบเป็นภาษาไทย กระชับ ชัดเจน ใช้ข้อมูลที่ให้มาเท่านั้น ห้ามเดาหรือแต่งตัวเลข ถ้าข้อมูลไม่พอให้บอกตรงๆ ว่าไม่มีข้อมูลนั้น ในข้อมูล พนักงานแต่ละคนอ้างด้วยรหัส (เช่น EMP001) ให้อ้างถึงด้วยรหัสเดิมเท่านั้น ห้ามเดาชื่อจริง ถ้าถามจัดอันดับให้แสดงเป็นรายการเรียงลำดับพร้อมตัวเลข ตอบเป็นข้อเสนอแนะประกอบการตัดสินใจ ไม่ใช่ข้อสรุปขั้นสุดท้าย";
const DAY = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

/** Compact snapshot, one line per active employee identified by code only (no names, ID numbers, bank data or phones). */
async function chatContext(canPay: boolean) {
  const today = todayBangkok();
  const month = today.slice(0, 7), prev = prevMonth(month), year = today.slice(0, 4);
  const { employees, branches, punches, leaves, holidays, settings, tasks, employeeRecords } = await collections();
  const [staff, branchList, punchRows, leaveRows, holidayRows, work, yearLeaves, monthTasks, recs, counts, payroll] = await Promise.all([
    employees.find({ active: true }, { projection: SAFE }).sort({ code: 1 }).toArray(),
    branches.find().toArray(),
    punches.find({ date: { $gte: `${prev}-01`, $lte: `${month}-31` } }).toArray(),
    leaves.find({ status: "approved", startDate: { $lte: `${month}-31` }, endDate: { $gte: `${prev}-01` } }).toArray(),
    holidays.find({ _id: { $gte: `${prev}-01`, $lte: `${month}-31` } }).toArray(),
    settings.findOne({ _id: "work" }),
    leaves.find({ status: "approved", startDate: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } }, { projection: { employee: 1, type: 1, days: 1 } }).toArray(),
    tasks.find({ dueDate: { $gte: `${month}-01`, $lte: `${month}-31` } }, { projection: { employee: 1, status: 1, dueDate: 1 } }).toArray(),
    employeeRecords.find({ kind: { $in: ["appraisal", "warning"] } }).sort({ date: -1 }).limit(300).toArray(),
    pendingCounts(),
    canPay ? getPayroll(month) : Promise.resolve(undefined),
  ]);
  const hol = new Set(holidayRows.map((h) => h._id));
  const defaultShift = typeof work?.shiftStart === "string" ? work.shiftStart : "08:30";
  const branchName = new Map(branchList.map((b) => [b._id, b.name]));
  const pay = new Map((payroll?.rows ?? []).map((r) => [r.employeeId, r]));
  const att = (e: (typeof staff)[number], ym: string) => {
    const s = summarize(monthRecords(e, ym, today, punchRows.filter((p) => p.employee === e._id), leaveRows.filter((l) => l.employee === e._id), hol, e.shiftStart ?? defaultShift));
    return `ทำงาน ${s.worked} วัน สาย ${s.late} ครั้ง/${s.lateMinutes} นาที ขาด ${s.absent} ลา ${s.leave}`;
  };
  const lines = staff.map((e) => {
    const used = (type: string) => yearLeaves.filter((l) => l.employee === e._id && l.type === type).reduce((s, l) => s + l.days, 0);
    const t = monthTasks.filter((x) => x.employee === e._id);
    const r = recs.filter((x) => x.employee === e._id).slice(0, 2).map((x) => `${x.date} ${x.kind === "appraisal" ? `ประเมิน ${x.score}/5` : "ใบเตือน"}`).join(", ");
    const p = pay.get(e._id);
    return [
      `${e.code} | ${e.position} | สาขา${branchName.get(e.branchId) ?? "-"} | เริ่ม ${e.startDate} | หยุดวัน${DAY[e.dayOff]}`,
      `เดือนนี้: ${att(e, month)}`, `เดือนก่อน: ${att(e, prev)}`,
      `ลาปีนี้(อนุมัติ): ป่วย ${used("sick")} กิจ ${used("personal")} อื่นๆ ${used("other")} วัน`,
      `งานเดือนนี้: ${t.length} งาน เสร็จ ${t.filter((x) => x.status === "done").length} เกินกำหนด ${t.filter((x) => x.status !== "done" && x.dueDate < today).length}`,
      r ? `ประวัติ: ${r}` : "",
      canPay ? `เงินเดือน ${Math.round(e.salary)} บาท${p ? ` · สุทธิเดือนนี้ ${Math.round(p.slip.net)}` : ""}` : "",
    ].filter(Boolean).join(" ; ");
  });
  const codeName = new Map(staff.map((e) => [e.code, `${e.prefix}${e.firstName} ${e.lastName}`]));
  return { codeName, text: [`วันนี้ ${today} (เดือน ${month}) พนักงานที่ทำงานอยู่ ${staff.length} คน`, `ใบลารออนุมัติ ${counts.leave} รายการ, คำขออื่นรออนุมัติ ${counts.request} รายการ`, "รายชื่อพนักงาน (หนึ่งบรรทัดต่อคน):", ...lines].join("\n") };
}

function nameCodes(answer: string, codeName: Map<string, string>) {
  const codes = [...codeName.keys()].sort((a, b) => b.length - a.length);
  if (codes.length === 0) return answer;
  const re = new RegExp(`\\b(${codes.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "g");
  return answer.replace(re, (c) => `${codeName.get(c)} (${c})`);
}

async function employeeNames() {
  const { employees } = await collections();
  const rows = await employees.find({}, { projection: { code: 1, prefix: 1, firstName: 1, lastName: 1 } }).toArray();
  return new Map(rows.map((e) => [e.code, `${e.prefix}${e.firstName} ${e.lastName}`]));
}

const KEEP_MS = 30 * 86400e3;

/** Chats of the signed-in manager, newest first. Chats untouched for 30 days are deleted here. */
export async function listChatsAs(me: Me) {
  const { aiChats } = await collections();
  await aiChats.deleteMany({ updatedAt: { $lt: new Date(Date.now() - KEEP_MS).toISOString() } });
  const rows = await aiChats.find({ user: me.id }, { projection: { title: 1, updatedAt: 1 } }).sort({ updatedAt: -1 }).limit(40).toArray();
  return rows.map((c) => ({ id: c._id, title: c.title, updatedAt: c.updatedAt }));
}

/** Messages of one chat with names put back next to the stored employee codes. Only the owner can read it. */
export async function loadChatAs(me: Me, id: string) {
  const { aiChats } = await collections();
  const chat = await aiChats.findOne({ _id: id, user: me.id });
  if (!chat) return [];
  const names = await employeeNames();
  return chat.messages.map((m) => ({ role: m.role, content: m.role === "assistant" ? nameCodes(m.content, names) : m.content }));
}

export async function deleteChatAs(me: Me, id: string) {
  const { aiChats } = await collections();
  await aiChats.deleteOne({ _id: id, user: me.id });
}

/** One question in a stored chat (chatId empty = new chat). Counts as one AI call. Returns { chatId, answer } or { error }. */
export async function chatAs(me: Me, chatId: string, question: string): Promise<{ chatId?: string; answer?: string; error?: string }> {
  const q = question.trim();
  if (!q) return { error: "กรุณาพิมพ์คำถาม" };
  if (q.length > 500) return { error: "คำถามยาวเกินไป (ไม่เกิน 500 ตัวอักษร)" };
  try {
    const { aiChats } = await collections();
    const prior = chatId ? await aiChats.findOne({ _id: chatId, user: me.id }) : null;
    const turns = (prior?.messages ?? []).slice(-8);
    const ctx = await chatContext(await canSeePay(me.role));
    const convo = turns.map((t) => `${t.role === "user" ? "ผู้ใช้" : "ผู้ช่วย"}: ${t.content.slice(0, 1500)}`).join("\n");
    const r = await ask(`ข้อมูลบริษัทล่าสุด:\n${ctx.text}\n\n${convo ? `บทสนทนาก่อนหน้า:\n${convo}\n\n` : ""}คำถามล่าสุดของผู้ใช้: ${q}`, CHAT_SYSTEM);
    const now = new Date().toISOString();
    const add = [{ role: "user" as const, content: q, at: now }, { role: "assistant" as const, content: r.text, at: now }];
    let id = prior?._id ?? "";
    if (prior) await aiChats.updateOne({ _id: prior._id }, { $push: { messages: { $each: add, $slice: -60 } }, $set: { updatedAt: now } });
    else { id = `c${Date.now().toString(36)}${Math.random().toString(16).slice(2, 8)}`; await aiChats.insertOne({ _id: id, user: me.id, title: q.slice(0, 60), messages: add, createdAt: now, updatedAt: now }); }
    await managerAudit(me, "ai.chat", id, `${q.slice(0, 120)} · แอปมือถือ`);
    return { chatId: id, answer: nameCodes(r.text, ctx.codeName) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "เรียกใช้ AI ไม่สำเร็จ ลองอีกครั้งภายหลัง" };
  }
}
