"use client";

import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const calendarFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  dateStyle: "full",
});

export function AttendanceClock({
  compact = false,
  onTick,
}: {
  compact?: boolean;
  onTick?: (instant: Date) => void;
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timeout);
      if (document.hidden) return;
      const instant = new Date();
      setNow(instant);
      onTick?.(instant);
      timeout = setTimeout(tick, 1000 - instant.getMilliseconds());
    }
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [onTick]);

  return (
    <div className={compact ? "rh-clock compact" : "rh-clock"}>
      <span className="rh-clock-label">
        <Clock3 size={16} />
        Waktu sekarang
      </span>
      <div className="rh-clock-reading">
        <time role="timer" aria-live="off" dateTime={now?.toISOString()}>
          {now ? clockFormat.format(now) : "––:––:––"}
        </time>
        <span>WIB</span>
      </div>
      {!compact && (
        <div className="rh-clock-day">
          {now ? calendarFormat.format(now) : " "}
        </div>
      )}
    </div>
  );
}
