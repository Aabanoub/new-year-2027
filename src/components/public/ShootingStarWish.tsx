"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Send, Sparkles, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface TailSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export default function ShootingStarWish() {
  const [wishText, setWishText] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "launching" | "sent">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (animRef.current !== null) {
        cancelAnimationFrame(animRef.current);
      }
    };
  }, []);

  const runShootingStarAnimation = (originRect?: DOMRect) => {
    const canvas = skyCanvasRef.current;
    if (!canvas) {
      setStatus("sent");
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setStatus("sent");
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const startX = originRect ? originRect.left + originRect.width / 2 : width / 2;
    const startY = originRect ? originRect.top + originRect.height / 2 : height * 0.72;
    const endX = width * 0.85;
    const endY = height * 0.1;
    const ctrlX = width * 0.25;
    const ctrlY = height * 0.22;

    const sparkles: TailSparkle[] = [];
    const trail: Array<{ x: number; y: number }> = [];
    const durationMs = 1550;
    const startTime = performance.now();
    let burstFired = false;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 2.2);

      // Quadratic Bezier streak path across the sky
      const inv = 1 - eased;
      const x = inv * inv * startX + 2 * inv * eased * ctrlX + eased * eased * endX;
      const y = inv * inv * startY + 2 * inv * eased * ctrlY + eased * eased * endY;

      trail.push({ x, y });
      if (trail.length > 26) trail.shift();

      for (let i = 0; i < 3; i++) {
        sparkles.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 1.4,
          vy: (Math.random() - 0.2) * 1.4,
          life: 0,
          maxLife: 24 + Math.random() * 16,
          size: Math.random() * 2.2 + 0.8,
          color: i % 2 === 0 ? "245, 208, 138" : "232, 160, 191",
        });
      }

      ctx.clearRect(0, 0, width, height);

      // Draw luminous comet tail
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const prev = trail[i - 1];
          const curr = trail[i];
          const ratio = i / trail.length;
          ctx.strokeStyle = `rgba(245, 208, 138, ${ratio * 0.85})`;
          ctx.lineWidth = ratio * 4.5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      }

      // Update and render tail sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life += 1;
        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        ctx.fillStyle = `rgba(${s.color}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        if (s.life >= s.maxLife) {
          sparkles.splice(i, 1);
        }
      }

      // Glowing star head
      if (t < 0.98) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 24);
        glow.addColorStop(0, "rgba(255, 255, 255, 1)");
        glow.addColorStop(0.35, "rgba(245, 208, 138, 0.85)");
        glow.addColorStop(1, "rgba(245, 208, 138, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      if (t >= 0.86 && !burstFired) {
        burstFired = true;
        void confetti({
          particleCount: 40,
          spread: 55,
          origin: { x: endX / width, y: endY / height },
          colors: ["#F5D08A", "#FFF5DE", "#E8A0BF"],
        });
      }

      if (t < 1 || sparkles.length > 0) {
        animRef.current = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, width, height);
        setStatus("sent");
      }
    };

    animRef.current = requestAnimationFrame(step);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = wishText.trim();
    if (!trimmed || status === "submitting" || status === "launching") return;

    setErrorMsg(null);
    setStatus("submitting");

    try {
      const res = await fetch("/api/wishes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wish_text: trimmed }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Could not launch your wish right now.");
        setStatus("idle");
        return;
      }

      const rect = cardRef.current?.getBoundingClientRect();
      setWishText("");
      setStatus("launching");
      window.setTimeout(() => {
        runShootingStarAnimation(rect);
      }, 280);
    } catch {
      setErrorMsg("Network error. Please try launching your wish again.");
      setStatus("idle");
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7 }}
      className="relative"
    >
      {/* Fullscreen Shooting Star Trail Canvas */}
      <canvas
        ref={skyCanvasRef}
        className={`pointer-events-none fixed inset-0 z-50 h-full w-full ${
          status === "launching" ? "block" : "hidden"
        }`}
      />

      <div className="mb-4 flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.22em] text-[#f5d08a]/90">
        <Star className="h-4 w-4 text-[#e8a0bf]" />
        <span>2027 Shooting Star Wish</span>
      </div>

      <div ref={cardRef} className="glass-card relative overflow-hidden rounded-[1.85rem] p-6 sm:p-7">
        <AnimatePresence mode="wait">
          {status === "idle" || status === "submitting" ? (
            <motion.form
              key="wish-form"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.25, borderRadius: "999px" }}
              transition={{ duration: 0.35 }}
              onSubmit={(e) => void handleSubmit(e)}
              className="space-y-4"
            >
              <div>
                <h3 className="gold-gradient-text font-serif text-2xl font-semibold">
                  Make a Wish for 2027
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300/80">
                  Write a wish, a prayer, or something you want to remember — then launch it into the midnight sky.
                </p>
              </div>

              <div className="relative">
                <textarea
                  dir="auto"
                  rows={4}
                  maxLength={1000}
                  value={wishText}
                  onChange={(e) => setWishText(e.target.value)}
                  placeholder="Write your 2027 wish here... (English or العربية)"
                  className="w-full resize-none rounded-2xl border border-[#f5d08a]/25 bg-[#070914]/75 px-4 py-3.5 text-sm leading-relaxed text-[#fff7e6] placeholder:text-slate-500 focus:border-[#f5d08a]/65 focus:outline-none"
                />
                {wishText.length > 750 && (
                  <span className="absolute right-3 bottom-3 text-[10px] tabular-nums text-[#f5d08a]/70">
                    {wishText.length}/1000
                  </span>
                )}
              </div>

              {errorMsg && (
                <p className="text-xs text-rose-300">{errorMsg}</p>
              )}

              <button
                type="submit"
                disabled={status === "submitting" || wishText.trim().length === 0}
                className="gold-shimmer-btn flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-[#fff6e3] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4 text-[#f5d08a]" />
                <span>
                  {status === "submitting" ? "Launching into the stars..." : "Launch Wish ✨"}
                </span>
              </button>
            </motion.form>
          ) : status === "launching" ? (
            <motion.div
              key="wish-orb"
              initial={{ scale: 0.4, opacity: 0.8 }}
              animate={{ scale: 1.15, opacity: 0 }}
              transition={{ duration: 0.7 }}
              className="flex min-h-[190px] flex-col items-center justify-center text-center"
            >
              <div className="h-14 w-14 rounded-full bg-gradient-to-br from-[#fff5de] via-[#f5d08a] to-[#e8a0bf] shadow-[0_0_45px_rgba(245,208,138,0.9)]" />
              <p className="mt-4 text-xs tracking-widest uppercase text-[#fae5ba]">
                Sending across the night sky...
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="wish-sent"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex min-h-[190px] flex-col items-center justify-center py-4 text-center"
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#f5d08a]/40 bg-[#f5d08a]/15 text-[#f5d08a]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h4 className="gold-gradient-text font-serif text-2xl font-semibold">
                Wish Launched ✨
              </h4>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-300/85">
                Your 2027 wish is glowing among the stars and safely kept forever.
              </p>
              <button
                type="button"
                onClick={() => setStatus("idle")}
                className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#f5d08a]/35 bg-[#0f1428]/80 px-5 py-2.5 text-xs font-semibold text-[#fae5ba] transition hover:border-[#f5d08a]/65"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#f5d08a]" />
                <span>Launch Another Wish</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
