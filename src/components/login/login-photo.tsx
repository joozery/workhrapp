import Image from "next/image";

export function LoginPhoto() {
  return (
    <figure className="login-photo">
      <Image src="/thr-team.webp" alt="ทีมฝ่ายบุคคลแนะนำงานให้พนักงานใหม่ในออฟฟิศ" fill sizes="(max-width: 760px) 100vw, 560px" />
      <figcaption>พื้นที่ทำงานของทีมบน THR</figcaption>
    </figure>
  );
}
