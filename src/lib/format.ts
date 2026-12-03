export const baht = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const num = (n: number) => n.toLocaleString("th-TH", { maximumFractionDigits: 0 });

function parseISODate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d ?? 1);
}

export const thaiDate = (iso: string) =>
  new Intl.DateTimeFormat("th-TH", { dateStyle: "long" }).format(parseISODate(iso));

export const thaiShortDate = (iso: string) =>
  new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", weekday: "short" }).format(
    parseISODate(iso),
  );

export const thaiMonth = (ym: string) =>
  new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric" }).format(parseISODate(ym));

export { parseISODate };

const DIGITS = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const UNITS = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

function readBelowMillion(n: number, trailingEt: boolean): string {
  const s = String(n);
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const d = Number(s[i]);
    const pos = s.length - i - 1;
    if (d === 0) continue;
    if (pos === 1 && d === 1) out += "สิบ";
    else if (pos === 1 && d === 2) out += "ยี่สิบ";
    else if (pos === 0 && d === 1 && (s.length > 1 || trailingEt)) out += "เอ็ด";
    else out += DIGITS[d] + UNITS[pos];
  }
  return out;
}

function readInt(n: number, trailingEt = false): string {
  if (n >= 1_000_000) {
    const rest = n % 1_000_000;
    return readInt(Math.floor(n / 1_000_000)) + "ล้าน" + (rest ? readBelowMillion(rest, true) : "");
  }
  return readBelowMillion(n, trailingEt);
}

/** 15500.25 -> "หนึ่งหมื่นห้าพันห้าร้อยบาทยี่สิบห้าสตางค์" */
export function bahtText(amount: number) {
  const whole = Math.floor(amount);
  const satang = Math.round((amount - whole) * 100);
  const head = whole === 0 ? "ศูนย์" : readInt(whole);
  return head + "บาท" + (satang ? readInt(satang) + "สตางค์" : "ถ้วน");
}

export const thaiWorkTime = (timestamp: string) =>
  new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Bangkok" })
    .format(new Date(timestamp));

export const thaiWorkDate = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", dateStyle: "short" }).format(date);
