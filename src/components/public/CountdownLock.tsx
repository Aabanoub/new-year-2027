"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Lock, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CountdownParts } from "@/lib/types";

interface CountdownLockProps {
  unlockAt: string;
  serverNow: string;
  title: string;
  subtitle: string;
  onCountdownComplete: () => void;
  footerAction?: React.ReactNode;
}

function computeRemainingFromDiff(diffMs: number): CountdownParts {
  const diff = Math.max(0, diffMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds, totalMs: diff };
}

function padTwo(val: number): string {
  return String(val).padStart(2, "0");
}

export default function CountdownLock({
  unlockAt,
  serverNow,
  title,
  subtitle,
  onCountdownComplete,
  footerAction,
}: CountdownLockProps) {
  const targetMs = useMemo(() => Date.parse(unlockAt), [unlockAt]);
  const initialServerMs = useMemo(() => Date.parse(serverNow), [serverNow]);

  const [remaining, setRemaining] = useState<CountdownParts>(() =>
    computeRemainingFromDiff(
      Number.isNaN(targetMs) || Number.isNaN(initialServerMs)
        ? 0
        : targetMs - initialServerMs
    )
  );
  const completedRef = useRef(false);

  useEffect(() => {
    completedRef.current = false;
    const mountClientMs = Date.now();
    const offset = Number.isNaN(initialServerMs) ? 0 : initialServerMs - mountClientMs;

    const tick = () => {
      const next = computeRemainingFromDiff(targetMs - (Date.now() + offset));
      setRemaining(next);
      if (next.totalMs <= 0 && !completedRef.current) {
        completedRef.current = true;
        onCountdownComplete();
      }
    };

    const rafId = window.requestAnimationFrame(tick);
    const interval = window.setInterval(tick, 250);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(interval);
    };
  }, [targetMs, initialServerMs, onCountdownComplete]);

  const units = [
    { label: "Days", value: padTwo(remaining.days) },
    { label: "Hours", value: padTwo(remaining.hours) },
    { label: "Minutes", value: padTwo(remaining.minutes) },
    { label: "Seconds", value: padTwo(remaining.seconds) },
  ];

  const formattedUnlockDate = useMemo(() => {
    if (Number.isNaN(targetMs)) return "2027-01-01 00:00";
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone: "Africa/Cairo",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(targetMs));
    } catch {
      return "Midnight 2027";
    }
  }, [targetMs]);

  return (
    <motion.main
      key="countdown-lock"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.65 }}
      className="relative z-10 flex min-h-dvh flex-col items-center justify-center px-5 py-16 text-center safe-top safe-bottom"
    >
      <div className="relative mx-auto w-full max-w-md">
        <div className="animate-pulse-ring pointer-events-none absolute -inset-6 rounded-[2.2rem] border border-[#f5d08a]/15" />
        <div className="pointer-events-none absolute -inset-12 rounded-[2.8rem] border border-[#e8a0bf]/10" />

        <div className="glass-card relative rounded-[2rem] px-5 py-9 sm:px-8 sm:py-11">
          <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-[#f5d08a]/30 bg-[#f5d08a]/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#fae5ba]">
            <Lock className="h-3.5 w-3.5 text-[#f5d08a]" />
            <span>Locked Until Midnight</span>
          </div>

          <h1
            dir="auto"
            className="gold-gradient-text font-serif text-3xl leading-tight font-semibold sm:text-4xl"
          >
            {title}
          </h1>

          <p
            dir="auto"
            className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-slate-300/85"
          >
            {subtitle}
          </p>

          <div className="mt-8 grid grid-cols-4 gap-2.5 sm:gap-3">
            {units.map((unit, idx) => (
              <div
                key={unit.label}
                className={`relative overflow-hidden rounded-2xl border px-2 py-3.5 sm:py-4 ${
                  idx === 3
                    ? "border-[#e8a0bf]/40 bg-[#e8a0bf]/10 shadow-[0_0_24px_rgba(232,160,191,0.18)]"
                    : "border-[#f5d08a]/25 bg-[#0a0d1c]/75"
                }`}
              >
                <div className="relative flex h-10 items-center justify-center sm:h-12">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={unit.value}
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -8, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="font-serif text-2xl font-bold tabular-nums text-[#fff5de] sm:text-3xl"
                    >
                      {unit.value}
                    </motion.span>
                  </AnimatePresence>
                </div>
                <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.18em] text-[#f5d08a]/80">
                  {unit.label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-7 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-[#f5d08a]/80" />
            <span>Unlocks {formattedUnlockDate} (Cairo Time)</span>
          </div>

          {footerAction && <div className="mt-6 flex justify-center">{footerAction}</div>}
        </div>
      </div>
    </motion.main>
  );
}
