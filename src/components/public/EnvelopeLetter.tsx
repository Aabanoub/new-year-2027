"use client";

import { AnimatePresence, motion } from "framer-motion";
import { MailOpen, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";

interface EnvelopeLetterProps {
  title: string;
  body: string;
}

export default function EnvelopeLetter({ title, body }: EnvelopeLetterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const paragraphs = body
    .split(/\n+/)
    .map((line) => line.trimEnd())
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""));

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7 }}
      className="relative"
    >
      <div className="mb-4 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#f5d08a]/90">
          <MailOpen className="h-4 w-4 text-[#e8a0bf]" />
          <span>A Letter For You</span>
        </div>

        {isOpen && (
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d08a]/25 bg-[#0f1428]/70 px-3 py-1 text-[11px] font-medium text-[#fae5ba] transition hover:border-[#f5d08a]/50"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Close Envelope</span>
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {!isOpen ? (
          <motion.button
            key="closed-envelope"
            type="button"
            onClick={() => setIsOpen(true)}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.03, y: -12 }}
            transition={{ duration: 0.45 }}
            whileTap={{ scale: 0.98 }}
            className="group relative block w-full overflow-hidden rounded-[1.85rem] border border-[#f5d08a]/35 bg-gradient-to-br from-[#171d3a] via-[#10142a] to-[#090c1a] p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
          >
            {/* 3D Envelope Flap Visual */}
            <div className="relative mx-auto h-52 w-full max-w-sm overflow-hidden rounded-2xl border border-[#f5d08a]/25 bg-gradient-to-b from-[#1a2142] to-[#0d1124] shadow-inner">
              {/* Envelope diagonal pocket lines */}
              <svg
                viewBox="0 0 400 220"
                className="pointer-events-none absolute inset-0 h-full w-full"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="flapGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="rgba(245, 208, 138, 0.22)" />
                    <stop offset="100%" stopColor="rgba(232, 160, 191, 0.14)" />
                  </linearGradient>
                </defs>
                {/* Bottom pocket triangles */}
                <polygon
                  points="0,220 200,110 400,220"
                  fill="rgba(255,255,255,0.03)"
                  stroke="rgba(245,208,138,0.22)"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1="0"
                  x2="160"
                  y2="132"
                  stroke="rgba(245,208,138,0.18)"
                  strokeWidth="1"
                />
                <line
                  x1="400"
                  y1="0"
                  x2="240"
                  y2="132"
                  stroke="rgba(245,208,138,0.18)"
                  strokeWidth="1"
                />
                {/* Top triangular flap */}
                <polygon
                  points="0,0 400,0 200,126"
                  fill="url(#flapGrad)"
                  stroke="rgba(245,208,138,0.35)"
                  strokeWidth="1.2"
                />
              </svg>

              {/* Glowing Wax Seal */}
              <div className="absolute top-[52%] left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
                <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#f5d08a]/75 bg-gradient-to-br from-[#e8a0bf] via-[#c77497] to-[#8a3f62] shadow-[0_0_28px_rgba(232,160,191,0.55)] transition-transform duration-500 group-hover:scale-110">
                  <span className="font-serif text-sm font-bold tracking-wider text-[#fff7e6]">
                    2027
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col items-center">
              <p
                dir="auto"
                className="font-serif text-xl font-semibold text-[#fae5ba]"
              >
                {title}
              </p>
              <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#e8a0bf]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Tap wax seal to open your letter</span>
              </span>
            </div>
          </motion.button>
        ) : (
          <motion.div
            key="opened-letter"
            initial={{ opacity: 0, y: 28, rotateX: -12 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ type: "spring", stiffness: 160, damping: 20 }}
            className="glass-card relative overflow-hidden rounded-[1.85rem] px-6 py-8 sm:px-9 sm:py-10"
          >
            {/* Subtle paper sheen corner */}
            <div className="pointer-events-none absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-transparent via-[#f5d08a]/65 to-transparent" />

            <h2
              dir="auto"
              className="gold-gradient-text font-serif text-2xl font-semibold sm:text-3xl"
            >
              {title}
            </h2>

            <div className="mt-5 space-y-4 text-[15px] leading-[1.85] text-slate-100/90 sm:text-base">
              {paragraphs.length > 0 ? (
                paragraphs.map((paragraph, idx) => (
                  <p key={idx} dir="auto" className="whitespace-pre-wrap">
                    {paragraph}
                  </p>
                ))
              ) : (
                <p dir="auto" className="whitespace-pre-wrap">
                  {body}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
