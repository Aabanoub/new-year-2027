"use client";

import { useEffect, useRef } from "react";

interface Star {
  x: number;
  y: number;
  r: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
  isGold: boolean;
}

interface BokehOrb {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  color: string;
}

interface AmbientShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export default function AmbientStarfield() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const isMobile = width < 640;
    const starCount = isMobile ? 55 : 95;
    const bokehCount = isMobile ? 7 : 14;

    const stars: Star[] = [];
    const bokehs: BokehOrb[] = [];
    let shootingStar: AmbientShootingStar | null = null;
    let nextShootAt = performance.now() + 3500;

    const setupScene = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      stars.length = 0;
      for (let i = 0; i < starCount; i++) {
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * 1.45 + 0.35,
          alpha: Math.random() * 0.65 + 0.2,
          twinkleSpeed: Math.random() * 0.002 + 0.0008,
          phase: Math.random() * Math.PI * 2,
          isGold: Math.random() > 0.68,
        });
      }

      bokehs.length = 0;
      for (let i = 0; i < bokehCount; i++) {
        const isRose = i % 3 === 0;
        bokehs.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * (isMobile ? 36 : 54) + 22,
          vx: (Math.random() - 0.5) * 0.14,
          vy: -Math.random() * 0.12 - 0.04,
          alpha: Math.random() * 0.065 + 0.025,
          color: isRose ? "232, 160, 191" : "245, 208, 138",
        });
      }
    };

    setupScene();
    window.addEventListener("resize", setupScene);

    const render = (now: number) => {
      if (document.hidden) {
        animationId = requestAnimationFrame(render);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Soft floating bokeh
      for (const orb of bokehs) {
        orb.x += orb.vx;
        orb.y += orb.vy;
        if (orb.y < -orb.r * 2) {
          orb.y = height + orb.r * 2;
          orb.x = Math.random() * width;
        }
        if (orb.x < -orb.r * 2) orb.x = width + orb.r * 2;
        if (orb.x > width + orb.r * 2) orb.x = -orb.r * 2;

        const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        grad.addColorStop(0, `rgba(${orb.color}, ${orb.alpha})`);
        grad.addColorStop(1, `rgba(${orb.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp twinkling starfield
      for (const star of stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(now * star.twinkleSpeed + star.phase);
        const a = star.alpha * twinkle;
        ctx.fillStyle = star.isGold
          ? `rgba(245, 208, 138, ${a})`
          : `rgba(255, 249, 238, ${a})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle ambient shooting star every few seconds
      if (!shootingStar && now >= nextShootAt) {
        shootingStar = {
          x: Math.random() * width * 0.75,
          y: Math.random() * height * 0.35,
          vx: 5.2 + Math.random() * 2.5,
          vy: 2.3 + Math.random() * 1.4,
          life: 0,
          maxLife: 44,
        };
        nextShootAt = now + 5500 + Math.random() * 5500;
      }

      if (shootingStar) {
        shootingStar.x += shootingStar.vx;
        shootingStar.y += shootingStar.vy;
        shootingStar.life += 1;

        const progress = shootingStar.life / shootingStar.maxLife;
        const opacity = Math.sin(progress * Math.PI) * 0.85;
        const tailX = shootingStar.x - shootingStar.vx * 8;
        const tailY = shootingStar.y - shootingStar.vy * 8;

        const grad = ctx.createLinearGradient(
          shootingStar.x,
          shootingStar.y,
          tailX,
          tailY
        );
        grad.addColorStop(0, `rgba(255, 245, 222, ${opacity})`);
        grad.addColorStop(0.5, `rgba(245, 208, 138, ${opacity * 0.55})`);
        grad.addColorStop(1, "rgba(245, 208, 138, 0)");

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(shootingStar.x, shootingStar.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        if (shootingStar.life >= shootingStar.maxLife) {
          shootingStar = null;
        }
      }

      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", setupScene);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute -top-32 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full opacity-25 blur-[110px]"
        style={{
          background:
            "radial-gradient(circle, rgba(245,208,138,0.42) 0%, rgba(232,160,191,0.18) 50%, transparent 75%)",
        }}
      />
      <div
        className="absolute -bottom-40 -right-24 h-[360px] w-[360px] rounded-full opacity-20 blur-[100px]"
        style={{
          background:
            "radial-gradient(circle, rgba(232,160,191,0.45) 0%, rgba(18,22,41,0) 75%)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
