"use client";

import React, { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export function ScrollToTopButton({
  containerRef,
  bottomOffsetClass = "bottom-6 right-5",
  forceHidden = false,
}: {
  containerRef?: React.RefObject<HTMLElement | null>;
  bottomOffsetClass?: string;
  forceHidden?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const check = () => {
      const winY = typeof window !== "undefined" ? window.scrollY : 0;
      const boxY = containerRef?.current?.scrollTop ?? 0;
      setVisible(winY > 260 || boxY > 260);
    };

    check();
    window.addEventListener("scroll", check, { passive: true });
    const boxEl = containerRef?.current;
    boxEl?.addEventListener("scroll", check, { passive: true });

    return () => {
      window.removeEventListener("scroll", check);
      boxEl?.removeEventListener("scroll", check);
    };
  }, [containerRef]);

  function handleScrollTop() {
    containerRef?.current?.scrollTo({ top: 0, behavior: "smooth" });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label="Scroll to top"
      title="Back to top"
      className={`fixed z-40 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-slate-900/90 text-white shadow-lg backdrop-blur-xs transition-all duration-300 hover:-translate-y-1 hover:bg-[#F05C4F] hover:shadow-xl active:scale-95 sm:h-11 sm:w-11 ${bottomOffsetClass} ${
        visible && !forceHidden
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <ArrowUp className="h-5 w-5" />
    </button>
  );
}
