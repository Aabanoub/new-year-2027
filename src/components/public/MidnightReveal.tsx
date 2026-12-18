"use client";

import { motion } from "framer-motion";
import { Gift, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import confetti from "canvas-confetti";
import { Fireworks } from "fireworks-js";

interface MidnightRevealProps {
  revealTitle: string;
  revealSubtitle: string;
  onOpenSurprise: () => void;
}

export default function MidnightReveal({
  revealTitle,
  revealSubtitle,
  onOpenSurprise,
}: MidnightRevealProps) {
  const fireworksContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = fireworksContainerRef.current;
    let fireworks: Fireworks | null = null;

    if (container) {
      fireworks = new Fireworks(container, {
        autoresize: true,
        opacity: 0.55,
        acceleration: 1.03,
        friction: 0.97,
        gravity: 1.45,
        particles: 72,
        traceLength: 3,
        traceSpeed: 9,
        explosion: 6,
        intensity: 30,
        flickering: 45,
        lineStyle: "round",
        hue: {
          min: 28,
          max: 52,
        },
        delay: {
          min: 22,
          max: 45,
        },
        rocketsPoint: {
          min: 30,
          max: 70,
        },
        brightness: {
          min: 60,
          max: 92,
        },
      });
      fireworks.start();
    }

    // Synchronized golden confetti bursts
    const colors = ["#F5D08A", "#FFF5DE", "#E8A0BF", "#D4AF37", "#FAE5BA"];
    const fireSideBurst = () => {
      void confetti({
        particleCount: 55,
        angle: 60,
        spread: 60,
        origin: { x: 0.05, y: 0.65 },
        colors,
      });
      void confetti({
        particleCount: 55,
        angle: 120,
        spread: 60,
        origin: { x: 0.95, y: 0.65 },
        colors,
      });
    };

    void confetti({
      particleCount: 95,
      spread: 90,
      origin: { y: 0.55 },
      colors,
    });
    const t1 = window.setTimeout(fireSideBurst, 450);
    const t2 = window.setTimeout(fireSideBurst, 1400);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (fireworks) {
        fireworks.stop(true);
      }
    };
  }, []);

  return (
    <motion.div
      key="midnight-reveal"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.7 }}
      className="relative z-10 flex min-h-dvh flex-col items-center justify-center px-6 py-12 text-center safe-top safe-bottom"
    >
      {/* Fullscreen Fireworks Canvas Layer */}
      <div
        ref={fireworksContainerRef}
        className="pointer-events-none fixed inset-0 z-10 h-full w-full"
        aria-hidden="true"
      />

      <div className="relative z-20 mx-auto flex max-w-md flex-col items-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 180, damping: 16, delay: 0.15 }}
          className="mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-[#f5d08a]/45 bg-gradient-to-br from-[#f5d08a]/25 to-[#e8a0bf]/15 shadow-[0_0_50px_rgba(245,208,138,0.35)]"
        >
          <Sparkles className="h-9 w-9 text-[#f5d08a]" />
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-[#e8a0bf]"
        >
          The Clock Struck Midnight
        </motion.p>

        <motion.h1
          dir="auto"
          initial={{ opacity: 0, y: 20, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.85, delay: 0.45 }}
          className="gold-gradient-text font-serif text-4xl leading-tight font-bold sm:text-5xl"
        >
          {revealTitle}
        </motion.h1>

        <motion.p
          dir="auto"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.65 }}
          className="mt-4 max-w-xs text-base leading-relaxed text-slate-200/90"
        >
          {revealSubtitle}
        </motion.p>

        <motion.button
          type="button"
          onClick={onOpenSurprise}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.9 }}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          className="gold-shimmer-btn group relative mt-10 inline-flex items-center gap-3 overflow-hidden rounded-full px-8 py-4 text-base font-semibold text-[#fff6e3]"
        >
          <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
          <Gift className="h-5 w-5 text-[#f5d08a]" />
          <span>Open Your Surprise ✨</span>
        </motion.button>
      </div>
    </motion.div>
  );
}
