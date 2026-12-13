"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface AutoScrollCarouselProps<T> {
  items: T[];
  getKey: (item: T, renderIndex: number) => string;
  renderItem: (item: T, renderIndex: number) => React.ReactNode;
  speedPxPerMs?: number;
  leftLabel?: string;
  rightLabel?: string;
}

export function AutoScrollCarousel<T>({
  items,
  getKey,
  renderItem,
  speedPxPerMs = 0.045,
  leftLabel = "Scroll left",
  rightLabel = "Scroll right",
}: AutoScrollCarouselProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const manualPauseUntilRef = useRef(0);

  // Repeat cycles enough times so even 3-5 items exceed widescreen width and wrap seamlessly
  const repeatCount = items.length <= 1 ? 1 : items.length <= 6 ? 4 : 2;

  const displayItems = useMemo(() => {
    if (items.length === 0) return [];
    const out: T[] = [];
    for (let r = 0; r < repeatCount; r++) {
      out.push(...items);
    }
    return out;
  }, [items, repeatCount]);

  const scrollStep = useCallback(
    (direction: "left" | "right") => {
      const el = trackRef.current;
      if (!el || repeatCount <= 1) return;

      manualPauseUntilRef.current = Date.now() + 900;
      const cycleWidth = el.scrollWidth / repeatCount;
      const cardWidth = el.firstElementChild
        ? (el.firstElementChild as HTMLElement).getBoundingClientRect().width + 14
        : 220;

      if (direction === "left" && el.scrollLeft < cardWidth && cycleWidth > 0) {
        el.scrollLeft += cycleWidth;
      } else if (
        direction === "right" &&
        cycleWidth > 0 &&
        el.scrollLeft >= cycleWidth
      ) {
        el.scrollLeft -= cycleWidth;
      }

      el.scrollBy({
        left: direction === "right" ? cardWidth : -cardWidth,
        behavior: "smooth",
      });
    },
    [repeatCount]
  );

  useEffect(() => {
    if (items.length <= 1) return;

    let rafId = 0;
    let lastTime = performance.now();

    function tick(now: number) {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;

      const el = trackRef.current;
      if (el && !paused && Date.now() > manualPauseUntilRef.current) {
        const cycleWidth = el.scrollWidth / repeatCount;
        if (cycleWidth > 0 && el.scrollWidth > el.clientWidth + 10) {
          el.scrollLeft += dt * speedPxPerMs;
          if (el.scrollLeft >= cycleWidth) {
            el.scrollLeft -= cycleWidth;
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, items.length, repeatCount, speedPxPerMs]);

  if (items.length === 0) return null;

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      {items.length > 1 && (
        <button
          type="button"
          onClick={() => scrollStep("left")}
          aria-label={leftLabel}
          className="absolute -left-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-sm transition-all hover:border-[#128C7E] hover:bg-[#128C7E] hover:text-white sm:-left-3 sm:h-10 sm:w-10 sm:shadow-md"
        >
          <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
        </button>
      )}

      <div
        ref={trackRef}
        className="no-scrollbar flex gap-2.5 overflow-x-auto px-1 py-1.5 sm:gap-3.5"
      >
        {displayItems.map((item, idx) => (
          <React.Fragment key={getKey(item, idx)}>
            {renderItem(item, idx)}
          </React.Fragment>
        ))}
      </div>

      {items.length > 1 && (
        <button
          type="button"
          onClick={() => scrollStep("right")}
          aria-label={rightLabel}
          className="absolute -right-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-sm transition-all hover:border-[#128C7E] hover:bg-[#128C7E] hover:text-white sm:-right-3 sm:h-10 sm:w-10 sm:shadow-md"
        >
          <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
        </button>
      )}
    </div>
  );
}
