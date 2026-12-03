"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { WooBrand } from "@/components/woo-brand";
import "./login-entry.css";

const SPLASH_DURATION_MS = 1100;

export function LoginEntry({ children }: { children: ReactNode }) {
  const [showSplash, setShowSplash] = useState(true);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const timeout = window.setTimeout(() => setShowSplash(false), SPLASH_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <>
      <AnimatePresence initial={false}>
        {showSplash && (
          <motion.div
            key="splash"
            className="login-entry-splash"
            role="status"
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.3, ease: "easeOut" }}
          >
            <Image
              src="/wooyou-team.webp"
              alt=""
              fill
              sizes="100vw"
              loading="eager"
              fetchPriority="high"
              unoptimized
            />
            <div className="login-entry-brand">
              <WooBrand logoSrc="/wooyou-header-logo.webp" />
              <p>กำลังเปิดแอป…</p>
              <span className="login-entry-progress" aria-hidden="true" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="login-entry-content" hidden={showSplash}>{children}</div>
    </>
  );
}
