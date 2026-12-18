"use client";

import Image from "next/image";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { RotateCcw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

interface ScratchCardProps {
  promptText: string;
  revealText: string;
  revealImageUrl: string | null;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

export default function ScratchCard({
  promptText,
  revealText,
  revealImageUrl,
}: ScratchCardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const foilCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparkleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isRevealed, setIsRevealed] = useState(false);
  const [scratchProgress, setScratchProgress] = useState(0);

  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastPercentCheckRef = useRef(0);
  const revealedRef = useRef(false);
  const particlesRef = useRef<SparkleParticle[]>([]);
  const sparkleAnimRef = useRef<number | null>(null);

  const paintFoilLayer = useCallback(() => {
    const container = containerRef.current;
    const canvas = foilCanvasRef.current;
    const sparkleCanvas = sparkleCanvasRef.current;
    if (!container || !canvas || !sparkleCanvas) return;

    const rect = container.getBoundingClientRect();
    const width = Math.max(260, Math.floor(rect.width));
    const height = Math.max(220, Math.floor(rect.height));

    canvas.width = width;
    canvas.height = height;
    sparkleCanvas.width = width;
    sparkleCanvas.height = height;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, width, height);

    // Metallic champagne-gold foil base gradient
    const baseGrad = ctx.createLinearGradient(0, 0, width, height);
    baseGrad.addColorStop(0, "#cfa252");
    baseGrad.addColorStop(0.28, "#f7dc9c");
    baseGrad.addColorStop(0.52, "#d8a855");
    baseGrad.addColorStop(0.76, "#fae5ba");
    baseGrad.addColorStop(1, "#bd8c3e");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle brushed foil shimmer lines
    for (let i = -height; i < width + height; i += 8) {
      ctx.strokeStyle =
        i % 16 === 0
          ? "rgba(255, 250, 235, 0.14)"
          : "rgba(120, 82, 22, 0.08)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - height * 0.45, height);
      ctx.stroke();
    }

    // Fine metallic grain specks
    for (let i = 0; i < 420; i++) {
      const gx = Math.random() * width;
      const gy = Math.random() * height;
      ctx.fillStyle =
        i % 2 === 0 ? "rgba(255,255,255,0.2)" : "rgba(110,75,18,0.14)";
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }

    // Delicate inner border
    ctx.strokeStyle = "rgba(255, 248, 225, 0.48)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(12, 12, width - 24, height - 24);

    // Subtle etched foil prompt text
    ctx.fillStyle = "rgba(68, 43, 8, 0.86)";
    ctx.font = "600 16px 'Playfair Display', Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(promptText || "Scratch to reveal a secret ✨", width / 2, height / 2 - 6, width - 48);

    ctx.fillStyle = "rgba(84, 54, 12, 0.65)";
    ctx.font = "500 11px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("RUB WITH YOUR FINGER", width / 2, height / 2 + 22);
  }, [promptText]);

  useEffect(() => {
    paintFoilLayer();
  }, [paintFoilLayer]);

  useEffect(() => {
    const sparkleCanvas = sparkleCanvasRef.current;
    if (!sparkleCanvas) return;
    const ctx = sparkleCanvas.getContext("2d");
    if (!ctx) return;

    const tick = () => {
      ctx.clearRect(0, 0, sparkleCanvas.width, sparkleCanvas.height);
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.life += 1;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.fillStyle = `rgba(255, 245, 210, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        if (p.life >= p.maxLife) {
          list.splice(i, 1);
        }
      }
      sparkleAnimRef.current = requestAnimationFrame(tick);
    };

    sparkleAnimRef.current = requestAnimationFrame(tick);
    return () => {
      if (sparkleAnimRef.current !== null) {
        cancelAnimationFrame(sparkleAnimRef.current);
      }
    };
  }, []);

  const triggerRevealCelebration = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    setIsRevealed(true);
    setScratchProgress(100);

    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      const originX = (rect.left + rect.width / 2) / window.innerWidth;
      const originY = (rect.top + rect.height / 2) / window.innerHeight;
      void confetti({
        particleCount: 65,
        spread: 70,
        origin: { x: originX, y: originY },
        colors: ["#F5D08A", "#FFF5DE", "#E8A0BF", "#D4AF37"],
      });
    }
  }, []);

  const checkClearedPercentage = useCallback(() => {
    const canvas = foilCanvasRef.current;
    if (!canvas || revealedRef.current) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const { width, height } = canvas;
    const imgData = ctx.getImageData(0, 0, width, height).data;

    let transparent = 0;
    let sampled = 0;
    // Sample every 16th byte (every 4th pixel) for fast 60fps mobile checks
    for (let i = 3; i < imgData.length; i += 16) {
      sampled += 1;
      if (imgData[i] < 40) {
        transparent += 1;
      }
    }

    const pct = sampled > 0 ? Math.round((transparent / sampled) * 100) : 0;
    setScratchProgress(pct);

    if (pct >= 65) {
      triggerRevealCelebration();
    }
  }, [triggerRevealCelebration]);

  const emitSparkles = (x: number, y: number) => {
    for (let i = 0; i < 4; i++) {
      particlesRef.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 2.8,
        vy: (Math.random() - 0.8) * 2.6,
        life: 0,
        maxLife: 18 + Math.random() * 12,
        size: Math.random() * 2.1 + 0.9,
      });
    }
  };

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = foilCanvasRef.current;
    if (!canvas || revealedRef.current) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 42;

    ctx.beginPath();
    if (lastPointRef.current) {
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    } else {
      ctx.moveTo(x, y);
    }
    ctx.lineTo(x, y);
    ctx.stroke();

    lastPointRef.current = { x, y };
    emitSparkles(x, y);

    const now = performance.now();
    if (now - lastPercentCheckRef.current > 140) {
      lastPercentCheckRef.current = now;
      checkClearedPercentage();
    }
  };

  const handleReset = () => {
    revealedRef.current = false;
    setIsRevealed(false);
    setScratchProgress(0);
    lastPointRef.current = null;
    paintFoilLayer();
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7 }}
    >
      <div className="mb-4 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#f5d08a]/90">
          <Sparkles className="h-4 w-4 text-[#e8a0bf]" />
          <span>Golden Secret</span>
        </div>

        <div className="flex items-center gap-2">
          {!isRevealed && scratchProgress > 0 && (
            <span className="text-[11px] tabular-nums text-[#f5d08a]/75">
              {scratchProgress}%
            </span>
          )}
          {isRevealed && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-full border border-[#f5d08a]/25 bg-[#0f1428]/70 px-2.5 py-1 text-[11px] text-[#fae5ba] transition hover:border-[#f5d08a]/50"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Scratch Again</span>
            </button>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className="glass-card relative min-h-[260px] w-full overflow-hidden rounded-[1.85rem] select-none"
      >
        {/* Revealed Secret Layer Underneath */}
        <div className="relative z-0 flex min-h-[260px] flex-col items-center justify-center p-6 text-center">
          {revealImageUrl && (
            <div className="mb-4 w-full overflow-hidden rounded-2xl border border-[#f5d08a]/25">
              <Image
                src={revealImageUrl}
                alt="Secret reveal"
                width={900}
                height={600}
                unoptimized
                className="max-h-72 w-full object-cover"
              />
            </div>
          )}
          <p
            dir="auto"
            className="gold-gradient-text font-serif text-xl leading-relaxed font-semibold whitespace-pre-wrap sm:text-2xl"
          >
            {revealText}
          </p>
        </div>

        {/* Gold Foil Canvas Layer */}
        <canvas
          ref={foilCanvasRef}
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            if (revealedRef.current) return;
            isDrawingRef.current = true;
            lastPointRef.current = null;
            e.currentTarget.setPointerCapture(e.pointerId);
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isDrawingRef.current || revealedRef.current) return;
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            isDrawingRef.current = false;
            lastPointRef.current = null;
            checkClearedPercentage();
          }}
          onPointerCancel={() => {
            isDrawingRef.current = false;
            lastPointRef.current = null;
          }}
          className={`absolute inset-0 z-10 h-full w-full cursor-crosshair transition-opacity duration-700 ${
            isRevealed ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        />

        {/* Sparkle Particle Canvas Overlay */}
        <canvas
          ref={sparkleCanvasRef}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
        />
      </div>
    </motion.section>
  );
}
