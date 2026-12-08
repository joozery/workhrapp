import type { EmployeeDoc } from "@/lib/mongodb";

/** Round profile photo (served by /m/photo/[id] for managers) or the nickname initial. */
export function StaffAvatar({ e, size }: { e: Pick<EmployeeDoc, "_id" | "firstName" | "nickname" | "photo">; size?: number }) {
  const style = size ? { width: size, height: size, fontSize: size * 0.38 } : undefined;
  return (
    <span className="m-avatar" style={style}>
      {e.photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/m/photo/${e._id}?v=${e.photo.key.slice(-6)}`} alt="" /> : (e.nickname || e.firstName).slice(0, 1)}
    </span>
  );
}
