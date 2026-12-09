import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/home",
    name: "THR พนักงาน",
    short_name: "THR",
    description: "ดูเวลาเข้างาน ส่งคำขอ และเปิดเอกสารพนักงาน",
    lang: "th",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#f6f6f4",
    theme_color: "#ffffff",
    icons: [
      { src: "/thr-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/thr-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/thr-icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
