"use client";

import { motion } from "framer-motion";
import { AlertCircle, Sparkles, Volume2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

interface SplashGateProps {
  hasBgMusic: boolean;
  reactionRequired: boolean;
  splashImageUrl: string | null;
  cameraError: string | null;
  onEnter: () => Promise<void>;
}

export default function SplashGate({
  hasBgMusic,
  reactionRequired,
  splashImageUrl,
  cameraError,
  onEnter,
}: SplashGateProps) {
  const [entering, setEntering] = useState(false);

  const handleTap = async () => {
    if (entering) return;
    setEntering(true);
    try {
      await onEnter();
    } finally {
      setEntering(false);
    }
  };

  return (
    <motion.div
      key="splash-gate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.65, ease: "easeOut" }}
      className="relative z-10 flex min-h-dvh flex-col items-center justify-center px-6 py-12 text-center safe-top safe-bottom"
    >
      <div className="relative flex max-w-sm flex-col items-center">
        <div className="animate-pulse-ring pointer-events-none absolute -inset-12 rounded-full border border-[#f5d08a]/15" />
        <div className="pointer-events-none absolute -inset-24 rounded-full border border-[#e8a0bf]/10" />

        {splashImageUrl ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="mb-6 h-24 w-24 overflow-hidden rounded-full border-2 border-[#f5d08a]/55 shadow-[0_0_40px_rgba(245,208,138,0.28)]"
          >
            <Image
              src={splashImageUrl}
              alt="Midnight 2027"
              width={192}
              height={192}
              unoptimized
              className="h-full w-full object-cover"
            />
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-[#f5d08a]/35 bg-[#f5d08a]/10 shadow-[0_0_40px_rgba(245,208,138,0.22)]"
          >
            <Sparkles className="h-7 w-7 text-[#f5d08a]" />
          </motion.div>
        )}

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="mb-3 text-xs font-medium uppercase tracking-[0.32em] text-[#e8a0bf]/90"
        >
          A Private Invitation
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="gold-gradient-text font-serif text-4xl font-semibold tracking-tight sm:text-5xl"
        >
          Midnight 2027
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-4 text-sm leading-relaxed text-slate-300/85"
        >
          Something special was crafted just for you under the midnight stars.
        </motion.p>

        {cameraError && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-left text-xs leading-relaxed text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <span>{cameraError}</span>
          </motion.div>
        )}

        <motion.button
          type="button"
          onClick={() => void handleTap()}
          disabled={entering}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.52 }}
          whileTap={{ scale: 0.96 }}
          className="gold-shimmer-btn group relative mt-8 inline-flex items-center gap-3 overflow-hidden rounded-full px-10 py-4 text-base font-semibold tracking-wide text-[#fff6e3] transition hover:brightness-110 disabled:opacity-70"
        >
          <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
          <span>{entering ? "Opening..." : "Enter ✨"}</span>
        </motion.button>

        {reactionRequired && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.65 }}
            className="mt-4 max-w-xs text-[11px] leading-relaxed text-slate-400"
          >
            Tapping Enter requests camera &amp; microphone permission to record and save your reaction video.
          </motion.p>
        )}

        {hasBgMusic && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.7 }}
            className="mt-3 flex items-center gap-1.5 text-xs text-[#f5d08a]/75"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Turn on your sound for the full experience</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
