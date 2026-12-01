"use client";

import { useEffect, useState } from "react";

import { timeLeft } from "@/src/lib/format";

/** Live countdown to endTs (seconds), ticking every second. */
export default function Countdown({ endTs, className }: { endTs: number; className?: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(endTs - Math.floor(Date.now() / 1000));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endTs]);
  return <span className={className}>{left === null ? "…" : timeLeft(Math.max(left, 0))}</span>;
}
