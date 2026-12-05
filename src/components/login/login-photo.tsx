import Image from "next/image";

export function LoginPhoto() {
  return (
    <figure className="login-photo">
      <Image src="/tyre-space-team.webp" alt="ทีมงานศูนย์บริการยางกำลังดูข้อมูลบนแท็บเล็ต" fill sizes="(max-width: 760px) 100vw, 560px" />
      <figcaption>พื้นที่ทำงานของทีมบน Work HR</figcaption>
    </figure>
  );
}
