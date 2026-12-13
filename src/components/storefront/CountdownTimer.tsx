"use client";

import React, { useEffect, useState } from "react";

export function CountdownTimer({ endsAt }: { endsAt: string }) {
  const [expired, setExpired] = useState(false);
  const [remaining, setRemaining] = useState({
    hours: "00",
    mins: "00",
    sec: "00",
  });

  useEffect(() => {
    const target = new Date(endsAt).getTime();

    function tick() {
      const diff = target - Date.now();
      if (Number.isNaN(target) || diff <= 0) {
        setExpired(true);
        return;
      }
      setExpired(false);
      const totalSecs = Math.floor(diff / 1000);
      const hrs = Math.floor(totalSecs / 3600);
      const mins = Math.floor((totalSecs % 3600) / 60);
      const secs = totalSecs % 60;
      setRemaining({
        hours: String(hrs).padStart(2, "0"),
        mins: String(mins).padStart(2, "0"),
        sec: String(secs).padStart(2, "0"),
      });
    }

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  if (expired) return null;

  return (
    <div className="flex items-center gap-1.5">
      {[
        { label: "Hours", val: remaining.hours },
        { label: "Mins", val: remaining.mins },
        { label: "Sec", val: remaining.sec },
      ].map((box) => (
        <div
          key={box.label}
          className="flex min-w-[44px] flex-col items-center rounded border border-[#F05C4F] bg-white px-1.5 py-0.5 text-center leading-tight"
        >
          <span className="text-xs font-bold text-[#F05C4F]">{box.val}</span>
          <span className="text-[10px] font-medium text-[#F05C4F]">
            {box.label}
          </span>
        </div>
      ))}
    </div>
  );
}
