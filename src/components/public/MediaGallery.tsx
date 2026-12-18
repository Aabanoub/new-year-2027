"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Images, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioCoordinator } from "@/context/AudioContext";
import type { PublicGalleryItem } from "@/lib/types";

interface MediaGalleryProps {
  items: PublicGalleryItem[];
  previewUnlocked?: boolean;
}

export default function MediaGallery({
  items,
  previewUnlocked = false,
}: MediaGalleryProps) {
  const { beginVideoPlayback, endVideoPlayback } = useAudioCoordinator();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const activeItem = activeIndex !== null ? items[activeIndex] ?? null : null;

  const closeLightbox = useCallback(() => {
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    endVideoPlayback();
    setActiveIndex(null);
  }, [endVideoPlayback]);

  const showPrev = useCallback(() => {
    if (items.length <= 1 || activeIndex === null) return;
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    endVideoPlayback();
    setActiveIndex((activeIndex - 1 + items.length) % items.length);
  }, [activeIndex, endVideoPlayback, items.length]);

  const showNext = useCallback(() => {
    if (items.length <= 1 || activeIndex === null) return;
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    endVideoPlayback();
    setActiveIndex((activeIndex + 1) % items.length);
  }, [activeIndex, endVideoPlayback, items.length]);

  useEffect(() => {
    if (activeIndex === null) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") showPrev();
      if (e.key === "ArrowRight") showNext();
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeIndex, closeLightbox, showNext, showPrev]);

  useEffect(() => {
    return () => {
      endVideoPlayback();
    };
  }, [endVideoPlayback]);

  if (items.length === 0) {
    if (!previewUnlocked) return null;
    return (
      <section className="glass-card rounded-[1.85rem] p-5 text-center text-xs text-slate-400">
        Moments Gallery (upload photos &amp; videos in /admin to display them here)
      </section>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7 }}
    >
      <div className="mb-4 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#f5d08a]/90">
          <Images className="h-4 w-4 text-[#e8a0bf]" />
          <span>Our Moments</span>
        </div>
        <span className="text-[11px] text-slate-400">{items.length} memories</span>
      </div>

      {/* Mobile-first Bento Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {items.map((item, idx) => {
          const isFeatured = idx === 0 && items.length % 2 === 1;
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              whileTap={{ scale: 0.97 }}
              className={`glass-card group relative overflow-hidden rounded-2xl text-left transition hover:border-[#f5d08a]/45 ${
                isFeatured ? "col-span-2 aspect-[16/10]" : "aspect-[4/5]"
              }`}
            >
              {item.media_type === "image" ? (
                <Image
                  src={item.media_url}
                  alt={item.caption || "Memory"}
                  width={800}
                  height={800}
                  unoptimized
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="relative h-full w-full bg-[#090c1a]">
                  <video
                    src={item.media_url}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover opacity-90 transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#f5d08a]/60 bg-[#070914]/75 text-[#f5d08a] shadow-[0_0_24px_rgba(245,208,138,0.3)] backdrop-blur-md">
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </span>
                  </div>
                </div>
              )}

              {item.caption && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#070914]/90 via-[#070914]/50 to-transparent p-3 pt-8">
                  <p
                    dir="auto"
                    className="line-clamp-2 text-xs font-medium text-[#fff6e3]"
                  >
                    {item.caption}
                  </p>
                </div>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Fullscreen Swipe Lightbox */}
      <AnimatePresence>
        {activeItem && (
          <motion.div
            key="gallery-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#04060e]/95 px-4 py-8 backdrop-blur-xl safe-top safe-bottom"
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const startX = touchStartXRef.current;
              const endX = e.changedTouches[0]?.clientX;
              touchStartXRef.current = null;
              if (startX === null || endX === undefined) return;
              const delta = endX - startX;
              if (delta > 55) showPrev();
              if (delta < -55) showNext();
            }}
          >
            {/* Top Controls */}
            <div className="absolute top-4 right-4 left-4 flex items-center justify-between safe-top">
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300 tabular-nums">
                {(activeIndex ?? 0) + 1} / {items.length}
              </span>
              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close gallery preview"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#f5d08a]/35 bg-[#0f1428]/80 text-[#fae5ba] transition hover:bg-[#1a2142]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Media Content */}
            <motion.div
              key={activeItem.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.25 }}
              className="relative flex max-h-[75dvh] w-full max-w-2xl flex-col items-center justify-center"
            >
              {activeItem.media_type === "image" ? (
                <Image
                  src={activeItem.media_url}
                  alt={activeItem.caption || "Memory"}
                  width={1600}
                  height={1200}
                  unoptimized
                  className="h-auto max-h-[72dvh] w-auto max-w-full rounded-2xl border border-[#f5d08a]/25 object-contain shadow-2xl"
                />
              ) : (
                <video
                  ref={videoRef}
                  src={activeItem.media_url}
                  controls
                  autoPlay
                  playsInline
                  onPlay={() => {
                    beginVideoPlayback(() => {
                      videoRef.current?.pause();
                    });
                  }}
                  onPause={() => {
                    endVideoPlayback();
                  }}
                  onEnded={() => {
                    endVideoPlayback();
                  }}
                  className="max-h-[72dvh] w-full rounded-2xl border border-[#f5d08a]/25 bg-black shadow-2xl"
                />
              )}

              {activeItem.caption && (
                <p
                  dir="auto"
                  className="mt-4 max-w-lg text-center text-sm leading-relaxed text-[#fae5ba]"
                >
                  {activeItem.caption}
                </p>
              )}
            </motion.div>

            {/* Navigation Arrows */}
            {items.length > 1 && (
              <div className="mt-5 flex items-center gap-4">
                <button
                  type="button"
                  onClick={showPrev}
                  aria-label="Previous item"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f5d08a]/30 bg-[#0f1428]/80 text-[#fae5ba] transition active:scale-95"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={showNext}
                  aria-label="Next item"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f5d08a]/30 bg-[#0f1428]/80 text-[#fae5ba] transition active:scale-95"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
