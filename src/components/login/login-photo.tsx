import Image from "next/image";

export function LoginPhoto() {
  return (
    <figure className="login-photo">
      <Image src="/wooyou-team.webp" alt="ทีมงานกำลังดูข้อมูลบนแท็บเล็ตด้วยกัน" fill sizes="(max-width: 760px) 100vw, 560px" />
      <figcaption>พื้นที่ทำงานของทีมบน Work HR</figcaption>
    </figure>
  );
}
