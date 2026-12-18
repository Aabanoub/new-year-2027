"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Heart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface TimeTogetherCounterProps {
  startDate: string;
  subtitle: string;
}

interface ElapsedTime {
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalDays: number;
}

function calculateElapsed(startMs: number, nowMs: number): ElapsedTime {
  if (Number.isNaN(startMs) || nowMs <= startMs) {
    return {
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalDays: 0,
    };
  }

  const start = new Date(startMs);
  const now = new Date(nowMs);

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();
  let hours = now.getHours() - start.getHours();
  let minutes = now.getMinutes() - start.getMinutes();
  let seconds = now.getSeconds() - start.getSeconds();

  if (seconds < 0) {
    seconds += 60;
    minutes -= 1;
  }
  if (minutes < 0) {
    minutes += 60;
    hours -= 1;
  }
  if (hours < 0) {
    hours += 24;
    days -= 1;
  }
  if (days < 0) {
    const prevMonthDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthDays;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  const totalDays = Math.floor((nowMs - startMs) / (1000 * 60 * 60 * 24));

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    hours: Math.max(0, hours),
    minutes: Math.max(0, minutes),
    seconds: Math.max(0, seconds),
    totalDays: Math.max(0, totalDays),
  };
}

function padTwo(n: number): string {
  return String(n).padStart(2, "0");
}

export default function TimeTogetherCounter({
  startDate,
  subtitle,
}: TimeTogetherCounterProps) {
  const startMs = useMemo(() => Date.parse(startDate), [startDate]);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => setNowMs(Date.now()));
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(id);
    };
  }, []);

  const elapsed = useMemo(
    () => calculateElapsed(startMs, nowMs ?? startMs),
    [startMs, nowMs]
  );

  const units = [
    ...(elapsed.years > 0 ? [{ label: "Years", value: String(elapsed.years), isSec: false }] : []),
    { label: "Months", value: padTwo(elapsed.months), isSec: false },
    { label: "Days", value: padTwo(elapsed.days), isSec: false },
    { label: "Hours", value: padTwo(elapsed.hours), isSec: false },
    { label: "Mins", value: padTwo(elapsed.minutes), isSec: false },
    { label: "Secs", value: padTwo(elapsed.seconds), isSec: true },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7 }}
      className="glass-card relative overflow-hidden rounded-[1.85rem] p-5 sm:p-7"
    >
      <div className="pointer-events-none absolute -top-16 right-4 h-36 w-36 rounded-full bg-[#f5d08a]/12 blur-3xl" />

      <div className="flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#e8a0bf]/35 bg-[#e8a0bf]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f5d08a]">
          <Heart className="h-3.5 w-3.5 fill-[#e8a0bf] text-[#e8a0bf]" />
          <span>Time Together</span>
        </div>

        <p
          dir="auto"
          className="mt-3 font-serif text-lg font-medium text-[#fae5ba] sm:text-xl"
        >
          {subtitle}
        </p>

        <div
          className={`mt-5 grid w-full gap-2.5 ${
            units.length === 6 ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-3 sm:grid-cols-5"
          }`}
        >
          {units.map((unit) => (
            <div
              key={unit.label}
              className={`relative overflow-hidden rounded-2xl border px-2 py-3 text-center transition ${
                unit.isSec
                  ? "border-[#f5d08a]/50 bg-gradient-to-b from-[#f5d08a]/18 to-[#e8a0bf]/10 shadow-[0_0_24px_rgba(245,208,138,0.22)]"
                  : "border-[#f5d08a]/20 bg-[#080b18]/70"
              }`}
            >
              <div className="relative flex h-9 items-center justify-center">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={unit.value}
                    initial={{ y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -8, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className={`font-serif text-2xl font-bold tabular-nums sm:text-[1.7rem] ${
                      unit.isSec ? "text-[#f5d08a]" : "text-[#fff7e6]"
                    }`}
                  >
                    {unit.value}
                  </motion.span>
                </AnimatePresence>
              </div>
              <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.18em] text-slate-300/75">
                {unit.label}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs tracking-wide text-slate-300/70">
          {elapsed.totalDays.toLocaleString()} days &amp; counting
        </p>
      </div>
    </motion.section>
  );
}
