import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/home",
    name: "Work HR พนักงาน",
    short_name: "Work HR",
    description: "ดูเวลาเข้างาน ส่งคำขอ และเปิดเอกสารพนักงาน",
    lang: "th",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#f5f4fa",
    theme_color: "#ffffff",
    icons: [
      { src: "/wooyou-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/wooyou-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/wooyou-icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
