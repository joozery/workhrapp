import Link from "next/link";
import { ChevronRight, LogIn, Settings2, Store } from "lucide-react";

const links = [
  { href: "/", label: "หน้าเข้าสู่ระบบ", icon: LogIn },
  { href: "/owner", label: "แอปเจ้าของร้าน", icon: Store },
  { href: "/admin", label: "หลังบ้านแอดมิน", icon: Settings2 },
];

export function ProfileDemoLinks() {
  return (
    <nav className="profile-card profile-demo" aria-labelledby="profile-demo-title">
      <h2 id="profile-demo-title" className="profile-card-title">สลับบทบาททดลองใช้งาน</h2>
      <ul>
        {links.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              <ChevronRight size={17} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
