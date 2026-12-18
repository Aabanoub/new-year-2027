"use client";

import confetti from "canvas-confetti";
import { Fireworks } from "fireworks-js";
import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function ReplayFireworks() {
  const [isPlaying, setIsPlaying] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const fwRef = useRef<Fireworks | null>(null);

  const triggerReplay = () => {
    if (isPlaying) return;
    setIsPlaying(true);

    void confetti({
      particleCount: 80,
      spread: 85,
      origin: { y: 0.72 },
      colors: ["#F5D08A", "#FFF5DE", "#E8A0BF", "#D4AF37"],
    });

    const container = containerRef.current;
    if (container) {
      const fw = new Fireworks(container, {
        autoresize: true,
        opacity: 0.55,
        acceleration: 1.03,
        friction: 0.97,
        gravity: 1.45,
        particles: 65,
        traceLength: 3,
        explosion: 6,
        intensity: 34,
        hue: { min: 28, max: 52 },
      });
      fw.start();
      fwRef.current = fw;
    }

    timeoutRef.current = window.setTimeout(() => {
      fwRef.current?.stop(true);
      fwRef.current = null;
      setIsPlaying(false);
    }, 4200);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
      fwRef.current?.stop(true);
    };
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        className={`pointer-events-none fixed inset-0 z-40 h-full w-full ${
          isPlaying ? "block" : "hidden"
        }`}
        aria-hidden="true"
      />
      <div className="flex justify-center pt-2">
        <button
          type="button"
          onClick={triggerReplay}
          disabled={isPlaying}
          className="glass-pill inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-semibold tracking-wide text-[#fae5ba] transition active:scale-95 hover:border-[#f5d08a]/55 disabled:opacity-65"
        >
          <Sparkles className="h-4 w-4 text-[#f5d08a]" />
          <span>{isPlaying ? "Lighting up the sky..." : "Replay Fireworks ✨"}</span>
        </button>
      </div>
    </>
  );
}
