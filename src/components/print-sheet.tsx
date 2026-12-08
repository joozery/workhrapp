"use client";

import { useEffect, useRef } from "react";

// Shows the fixed-size A4 sheet scaled to the available width (like a PDF viewer). Done in JS because
// CSS-only scaling is not reliable in iOS WebView.
export function PrintSheet({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const wrap = ref.current;
    if (!wrap) return;
    const fit = () => {
      const sheet = wrap.firstElementChild as HTMLElement | null;
      if (!sheet || !sheet.classList.contains("a4")) return;
      const w = wrap.clientWidth;
      const natural = sheet.offsetWidth; // 210mm in px
      if (!w || !natural) return;
      const s = w / natural;
      wrap.style.setProperty("--fit", String(s));
      wrap.style.setProperty("--sheet-h", `${Math.ceil(sheet.offsetHeight * s)}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    const watch = () => { const el = wrap.firstElementChild; if (el) ro.observe(el); fit(); };
    const mo = new MutationObserver(watch);
    mo.observe(wrap, { childList: true });
    watch();
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);
  return <div ref={ref} className="print-sheet">{children}</div>;
}
