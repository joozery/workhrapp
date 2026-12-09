import type { EmployeeDoc } from "@/lib/mongodb";

/** First letter; a Thai leading vowel (เ แ โ ใ ไ) stays with the next character so it never shows alone. */
const initial = (name: string) => { const c = Array.from(name); return c.length > 1 && /[\u0E40-\u0E44]/.test(c[0]) ? c[0] + c[1] : c[0] ?? "?"; };

/** Round profile photo (served by /m/photo/[id] for managers) or the nickname initial. */
export function StaffAvatar({ e, size }: { e: Pick<EmployeeDoc, "_id" | "firstName" | "nickname" | "photo">; size?: number }) {
  const style = size ? { width: size, height: size, fontSize: size * 0.38 } : undefined;
  return (
    <span className="m-avatar" style={style}>
      {e.photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/m/photo/${e._id}?v=${e.photo.key.slice(-6)}`} alt="" /> : initial(e.nickname || e.firstName)}
    </span>
  );
}
