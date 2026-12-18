"use client";

import { motion } from "framer-motion";
import { Music2, VolumeX } from "lucide-react";
import { useAudioCoordinator } from "@/context/AudioContext";

export default function MusicPill() {
  const { bgMusicUrl, isBgPlaying, isUserMuted, foregroundKind, toggleBgMusic } =
    useAudioCoordinator();

  if (!bgMusicUrl) return null;

  const statusText =
    foregroundKind === "voice"
      ? "Voice Note"
      : foregroundKind === "video"
        ? "Video Audio"
        : isBgPlaying
          ? "Sound On"
          : isUserMuted
            ? "Muted"
            : "Tap to Play";

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="fixed top-4 right-4 z-40 safe-top"
    >
      <button
        type="button"
        onClick={() => void toggleBgMusic()}
        aria-label={isBgPlaying ? "Pause background music" : "Play background music"}
        className="glass-pill group flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-medium text-[#fae5ba] transition active:scale-95 hover:border-[#f5d08a]/50"
      >
        {isBgPlaying ? (
          <span className="flex h-3.5 items-end gap-[2.5px]" aria-hidden="true">
            <span className="animate-eq-1 h-full w-[2.5px] origin-bottom rounded-full bg-[#f5d08a]" />
            <span className="animate-eq-2 h-full w-[2.5px] origin-bottom rounded-full bg-[#e8a0bf]" />
            <span className="animate-eq-3 h-full w-[2.5px] origin-bottom rounded-full bg-[#f5d08a]" />
          </span>
        ) : isUserMuted ? (
          <VolumeX className="h-3.5 w-3.5 text-[#e8a0bf]/80" />
        ) : (
          <Music2 className="h-3.5 w-3.5 text-[#f5d08a]" />
        )}
        <span className="tracking-wide">{statusText}</span>
      </button>
    </motion.div>
  );
}
