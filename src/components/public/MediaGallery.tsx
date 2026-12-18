"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioCoordinator } from "@/context/AudioContext";
import type { PublicGalleryItem } from "@/lib/types";

interface MediaGalleryProps {
  items: PublicGalleryItem[];
  previewUnlocked?: boolean;
}

const PHOTO_DURATION_MS = 5500;

function padTwo(n: number): string {
  return String(n).padStart(2, "0");
}

export default function MediaGallery({
  items,
  previewUnlocked = false,
}: MediaGalleryProps) {
  const { beginVideoPlayback, endVideoPlayback } = useAudioCoordinator();

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [coverIndex, setCoverIndex] = useState(0);
  const [slideProgress, setSlideProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [videoNeedsTap, setVideoNeedsTap] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const elapsedMsRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const pointerDownRef = useRef<{
    x: number;
    y: number;
    time: number;
    holdTimer: number | null;
    didHold: boolean;
  } | null>(null);

  const activeItem = activeIndex !== null ? items[activeIndex] ?? null : null;
  const isReelOpen = activeItem !== null;

  // Cycle cover preview image gently when closed and multiple images exist
  useEffect(() => {
    if (isReelOpen || items.length <= 1) return;
    const id = window.setInterval(() => {
      setCoverIndex((prev) => (prev + 1) % items.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [isReelOpen, items.length]);

  const resetSlideState = useCallback(() => {
    elapsedMsRef.current = 0;
    lastTickRef.current = null;
    setSlideProgress(0);
    setVideoNeedsTap(false);
  }, []);

  const closeReel = useCallback(() => {
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    endVideoPlayback();
    setActiveIndex(null);
    setIsPaused(false);
    setIsHolding(false);
    resetSlideState();
  }, [endVideoPlayback, resetSlideState]);

  const jumpToSlide = useCallback(
    (index: number) => {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      endVideoPlayback();
      resetSlideState();
      setIsPaused(false);
      setIsHolding(false);
      setActiveIndex(index);
    },
    [endVideoPlayback, resetSlideState]
  );

  const showPrev = useCallback(() => {
    if (activeIndex === null) return;
    if (activeIndex <= 0) {
      jumpToSlide(0);
      return;
    }
    jumpToSlide(activeIndex - 1);
  }, [activeIndex, jumpToSlide]);

  const showNext = useCallback(() => {
    if (activeIndex === null) return;
    if (activeIndex >= items.length - 1) {
      closeReel();
      return;
    }
    jumpToSlide(activeIndex + 1);
  }, [activeIndex, closeReel, items.length, jumpToSlide]);

  // 60fps progress timer for Photo slides
  useEffect(() => {
    if (!activeItem || activeItem.media_type !== "image" || isPaused || isHolding) {
      lastTickRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastTickRef.current === null) {
        lastTickRef.current = now;
      }
      const dt = now - lastTickRef.current;
      lastTickRef.current = now;
      elapsedMsRef.current += dt;

      const ratio = Math.min(1, elapsedMsRef.current / PHOTO_DURATION_MS);
      setSlideProgress(ratio);

      if (ratio >= 1) {
        showNext();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [activeItem, isPaused, isHolding, showNext]);

  // Pause / resume active video element when user pauses or holds
  useEffect(() => {
    const video = videoRef.current;
    if (!activeItem || activeItem.media_type !== "video" || !video) return;

    if (isPaused || isHolding) {
      if (!video.paused) {
        video.pause();
      }
    } else if (video.paused && !videoNeedsTap) {
      void video.play().catch(() => {
        setVideoNeedsTap(true);
      });
    }
  }, [activeItem, isPaused, isHolding, videoNeedsTap]);

  // Keyboard navigation while story reel is open
  useEffect(() => {
    if (!isReelOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeReel();
      else if (e.key === "ArrowLeft") showPrev();
      else if (e.key === "ArrowRight") showNext();
      else if (e.key === " ") {
        e.preventDefault();
        setIsPaused((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isReelOpen, closeReel, showNext, showPrev]);

  useEffect(() => {
    return () => {
      endVideoPlayback();
    };
  }, [endVideoPlayback]);

  if (items.length === 0) {
    if (!previewUnlocked) return null;
    return (
      <section className="glass-card rounded-[1.85rem] p-5 text-center text-xs text-slate-400">
        Story Reel (upload photos &amp; videos in /admin to display them here)
      </section>
    );
  }

  const coverItem = items[coverIndex % items.length] ?? items[0];

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-reel-control='true']")) return;
    const holdTimer = window.setTimeout(() => {
      if (pointerDownRef.current) {
        pointerDownRef.current.didHold = true;
      }
      setIsHolding(true);
    }, 180);

    pointerDownRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      holdTimer,
      didHold: false,
    };
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!start) return;

    if (start.holdTimer !== null) {
      window.clearTimeout(start.holdTimer);
    }

    if (isHolding) {
      setIsHolding(false);
    }

    if (start.didHold) return;
    if ((e.target as HTMLElement).closest("[data-reel-control='true']")) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    // Vertical swipe down closes reel
    if (dy > 85 && Math.abs(dy) > Math.abs(dx)) {
      closeReel();
      return;
    }

    // Horizontal swipe switches chapters
    if (Math.abs(dx) > 55) {
      if (dx > 0) showPrev();
      else showNext();
      return;
    }

    // Quick tap left 30% vs right 70%
    const rect = e.currentTarget.getBoundingClientRect();
    const tapX = e.clientX - rect.left;
    if (tapX < rect.width * 0.3) {
      showPrev();
    } else {
      showNext();
    }
  };

  const handleStagePointerCancel = () => {
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    if (start?.holdTimer !== null && start?.holdTimer !== undefined) {
      window.clearTimeout(start.holdTimer);
    }
    setIsHolding(false);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7 }}
    >
      <div className="mb-4 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#f5d08a]/90">
          <Film className="h-4 w-4 text-[#e8a0bf]" />
          <span>Our Story Reel</span>
        </div>
        <span className="text-[11px] text-slate-400">
          {items.length} {items.length === 1 ? "chapter" : "chapters"}
        </span>
      </div>

      {/* Cinematic Story Reel Cover Card */}
      <motion.button
        type="button"
        onClick={() => jumpToSlide(0)}
        whileTap={{ scale: 0.985 }}
        className="glass-card group relative block aspect-[4/5] w-full overflow-hidden rounded-[1.85rem] text-left shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={coverItem.id}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85 }}
            className="absolute inset-0"
          >
            {coverItem.media_type === "image" ? (
              <Image
                src={coverItem.media_url}
                alt={coverItem.caption || "Story cover"}
                width={1000}
                height={1250}
                unoptimized
                className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
              />
            ) : (
              <video
                src={coverItem.media_url}
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Velvet & Gold Atmospheric Scrim */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070914]/55 via-[#070914]/35 to-[#070914]/92" />

        {/* Top Chapter Progress Preview Pills */}
        <div className="pointer-events-none absolute top-4 right-4 left-4 flex gap-1.5">
          {items.slice(0, 12).map((item, idx) => (
            <span
              key={item.id}
              className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                idx === coverIndex % Math.min(items.length, 12)
                  ? "bg-[#f5d08a]"
                  : "bg-white/25"
              }`}
            />
          ))}
        </div>

        {/* Center Play Trigger */}
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-[#f5d08a]/65 bg-[#070914]/65 text-[#f5d08a] shadow-[0_0_40px_rgba(245,208,138,0.35)] backdrop-blur-md transition duration-500 group-hover:scale-110">
            <span className="animate-pulse-ring pointer-events-none absolute -inset-3 rounded-full border border-[#f5d08a]/30" />
            <Play className="ml-1 h-8 w-8 fill-current" />
          </div>

          <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#f5d08a]/30 bg-[#070914]/60 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#fae5ba] backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-[#f5d08a]" />
            <span>Tap to Watch Reel</span>
          </p>

          <h3 className="gold-gradient-text mt-3 font-serif text-2xl font-semibold sm:text-3xl">
            Moments of Us
          </h3>

          {coverItem.caption && (
            <p
              dir="auto"
              className="mt-2 line-clamp-2 max-w-xs text-xs leading-relaxed text-slate-200/85"
            >
              {coverItem.caption}
            </p>
          )}
        </div>
      </motion.button>

      {/* Quick Chapter Jump Strip */}
      {items.length > 1 && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => jumpToSlide(idx)}
              className="group relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-[#f5d08a]/25 bg-[#090c1a] transition hover:border-[#f5d08a]/65 active:scale-95"
            >
              {item.media_type === "image" ? (
                <Image
                  src={item.media_url}
                  alt={item.caption || `Chapter ${idx + 1}`}
                  width={160}
                  height={200}
                  unoptimized
                  className="h-full w-full object-cover opacity-85 transition group-hover:opacity-100"
                />
              ) : (
                <div className="relative h-full w-full">
                  <video
                    src={item.media_url}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover opacity-80"
                  />
                  <Play className="absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 fill-[#f5d08a] text-[#f5d08a] drop-shadow" />
                </div>
              )}
              <span className="absolute right-1 bottom-1 rounded bg-black/65 px-1 text-[9px] font-semibold tabular-nums text-[#fae5ba]">
                {padTwo(idx + 1)}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Full-Screen Cinematic Story Reel Viewer */}
      <AnimatePresence>
        {activeItem && activeIndex !== null && (
          <motion.div
            key="story-reel-viewer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onPointerDown={handleStagePointerDown}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerCancel}
            style={{ touchAction: "pan-y" }}
            className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#04060e] select-none safe-top safe-bottom"
          >
            {/* Full-Bleed Animated Media Stage */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeItem.id}
                initial={{ opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#04060e]"
              >
                {activeItem.media_type === "image" ? (
                  <motion.div
                    initial={{ scale: 1 }}
                    animate={{ scale: isPaused || isHolding ? 1.02 : 1.06 }}
                    transition={{ duration: PHOTO_DURATION_MS / 1000, ease: "linear" }}
                    className="h-full w-full"
                  >
                    <Image
                      src={activeItem.media_url}
                      alt={activeItem.caption || "Memory"}
                      width={1600}
                      height={2000}
                      unoptimized
                      className="h-full w-full object-contain sm:object-contain"
                    />
                  </motion.div>
                ) : (
                  <video
                    ref={videoRef}
                    src={activeItem.media_url}
                    autoPlay
                    playsInline
                    muted={isVideoMuted}
                    onPlay={() => {
                      setVideoNeedsTap(false);
                      if (!isVideoMuted) {
                        beginVideoPlayback(() => {
                          videoRef.current?.pause();
                          setIsPaused(true);
                        });
                      }
                    }}
                    onTimeUpdate={(e) => {
                      const el = e.currentTarget;
                      if (el.duration && Number.isFinite(el.duration)) {
                        setSlideProgress(Math.min(1, el.currentTime / el.duration));
                      }
                    }}
                    onPause={() => {
                      endVideoPlayback();
                    }}
                    onEnded={() => {
                      endVideoPlayback();
                      showNext();
                    }}
                    className="h-full w-full object-contain"
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {/* Top & Bottom Contrast Gradients */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#04060e]/85 via-[#04060e]/40 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#04060e]/92 via-[#04060e]/55 to-transparent" />

            {/* Top Progress Bars + Header Controls */}
            <div className="relative z-20 px-4 pt-3 safe-top">
              <div className="mx-auto flex max-w-2xl gap-1.5">
                {items.map((item, idx) => {
                  const pct =
                    idx < activeIndex
                      ? 100
                      : idx === activeIndex
                        ? Math.round(slideProgress * 1000) / 10
                        : 0;
                  return (
                    <div
                      key={item.id}
                      className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#f5d08a] to-[#fae5ba]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mx-auto mt-3 flex max-w-2xl items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[#f5d08a]/35 bg-[#070914]/65 px-3 py-1 text-[11px] font-semibold tabular-nums text-[#fae5ba] backdrop-blur-md">
                    {padTwo(activeIndex + 1)} / {padTwo(items.length)}
                  </span>
                  {(isPaused || isHolding) && (
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-md">
                      Paused
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2" data-reel-control="true">
                  {activeItem.media_type === "video" && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const nextMuted = !isVideoMuted;
                        setIsVideoMuted(nextMuted);
                        if (nextMuted) {
                          endVideoPlayback();
                        } else if (videoRef.current && !videoRef.current.paused) {
                          beginVideoPlayback(() => {
                            videoRef.current?.pause();
                            setIsPaused(true);
                          });
                        }
                      }}
                      aria-label={isVideoMuted ? "Unmute video" : "Mute video"}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#070914]/70 text-[#fae5ba] backdrop-blur-md transition hover:border-[#f5d08a]/50"
                    >
                      {isVideoMuted ? (
                        <VolumeX className="h-4 w-4 text-rose-300" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsPaused((prev) => !prev);
                    }}
                    aria-label={isPaused ? "Resume story" : "Pause story"}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#070914]/70 text-[#fae5ba] backdrop-blur-md transition hover:border-[#f5d08a]/50"
                  >
                    {isPaused ? (
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    ) : (
                      <Pause className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeReel();
                    }}
                    aria-label="Close story reel"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f5d08a]/35 bg-[#070914]/75 text-[#fae5ba] backdrop-blur-md transition hover:border-[#f5d08a]/70"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Fallback Play Button if Mobile Browser Paused Autoplay */}
            {activeItem.media_type === "video" && videoNeedsTap && (
              <div className="relative z-20 flex items-center justify-center" data-reel-control="true">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const v = videoRef.current;
                    if (!v) return;
                    setVideoNeedsTap(false);
                    setIsPaused(false);
                    void v.play().catch(() => setVideoNeedsTap(true));
                  }}
                  className="flex h-16 w-16 items-center justify-center rounded-full border border-[#f5d08a]/70 bg-[#070914]/80 text-[#f5d08a] shadow-[0_0_32px_rgba(245,208,138,0.4)] backdrop-blur-md"
                >
                  <Play className="ml-1 h-7 w-7 fill-current" />
                </button>
              </div>
            )}

            {/* Desktop Side Arrows */}
            {items.length > 1 && (
              <div
                className="pointer-events-none relative z-20 hidden items-center justify-between px-4 sm:flex"
                data-reel-control="true"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showPrev();
                  }}
                  aria-label="Previous chapter"
                  className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#070914]/65 text-[#fae5ba] backdrop-blur-md transition hover:border-[#f5d08a]/50"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showNext();
                  }}
                  aria-label="Next chapter"
                  className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#070914]/65 text-[#fae5ba] backdrop-blur-md transition hover:border-[#f5d08a]/50"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}

            {/* Bottom Caption & Tap Hint */}
            <div className="relative z-20 mx-auto w-full max-w-2xl px-5 pb-6 safe-bottom">
              <AnimatePresence mode="wait">
                {activeItem.caption && (
                  <motion.p
                    key={`cap-${activeItem.id}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.3 }}
                    dir="auto"
                    className="mb-3 text-center font-serif text-base leading-relaxed text-[#fff7e6] drop-shadow-md sm:text-lg"
                  >
                    {activeItem.caption}
                  </motion.p>
                )}
              </AnimatePresence>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Tap left / right &bull; Hold to pause</span>
                {activeIndex === items.length - 1 && (
                  <button
                    type="button"
                    data-reel-control="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeReel();
                    }}
                    className="rounded-full border border-[#f5d08a]/40 bg-[#f5d08a]/15 px-3 py-1 font-semibold text-[#fae5ba]"
                  >
                    Done ✨
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
