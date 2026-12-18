"use client";

import { motion } from "framer-motion";
import { Mic, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAudioCoordinator } from "@/context/AudioContext";

interface VoiceNotePlayerProps {
  voiceNoteUrl: string | null;
  previewUnlocked?: boolean;
}

const WAVE_BARS = [
  0.38, 0.62, 0.85, 0.52, 0.92, 0.68, 0.44, 0.78, 0.96, 0.6,
  0.48, 0.84, 0.72, 0.4, 0.88, 0.66, 0.54, 0.9, 0.74, 0.46,
  0.76, 0.94, 0.58, 0.42, 0.8, 0.64, 0.5, 0.36,
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function VoiceNotePlayer({
  voiceNoteUrl,
  previewUnlocked = false,
}: VoiceNotePlayerProps) {
  const { beginVoiceNote, endVoiceNote } = useAudioCoordinator();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl && !audioEl.paused) {
        audioEl.pause();
      }
      endVoiceNote();
    };
  }, [endVoiceNote]);

  if (!voiceNoteUrl) {
    if (!previewUnlocked) return null;
    return (
      <section className="glass-card rounded-[1.85rem] p-5 text-center text-xs text-slate-400">
        Voice Note Player (upload an audio file in /admin to enable)
      </section>
    );
  }

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      return;
    }

    beginVoiceNote(() => {
      audioRef.current?.pause();
    });

    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      endVoiceNote();
    }
  };

  const handleSeek = (nextTime: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7 }}
      className="glass-card relative overflow-hidden rounded-[1.85rem] p-5 sm:p-6"
    >
      <audio
        ref={audioRef}
        src={voiceNoteUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime || 0);
        }}
        onPause={() => {
          setIsPlaying(false);
          endVoiceNote();
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
          endVoiceNote();
        }}
      />

      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#f5d08a]/90">
          <Mic className="h-4 w-4 text-[#e8a0bf]" />
          <span>Voice Note</span>
        </div>
        <span className="text-[11px] font-medium tabular-nums text-slate-300/75">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <motion.button
          type="button"
          onClick={() => void togglePlay()}
          whileTap={{ scale: 0.92 }}
          aria-label={isPlaying ? "Pause voice note" : "Play voice note"}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#f5d08a]/60 bg-gradient-to-br from-[#f5d08a] to-[#e8a0bf] text-[#070914] shadow-[0_0_24px_rgba(245,208,138,0.35)] transition hover:brightness-110"
        >
          {isPlaying ? (
            <Pause className="h-6 w-6 fill-current" />
          ) : (
            <Play className="ml-0.5 h-6 w-6 fill-current" />
          )}
        </motion.button>

        <div className="flex-1">
          {/* Interactive Waveform Bars */}
          <div className="relative flex h-11 items-center gap-[3px]">
            {WAVE_BARS.map((heightRatio, idx) => {
              const barRatio = idx / (WAVE_BARS.length - 1);
              const isFilled = barRatio <= progressRatio;
              return (
                <motion.span
                  key={idx}
                  animate={
                    isPlaying
                      ? {
                          scaleY: [
                            heightRatio * 0.6,
                            Math.min(1, heightRatio * 1.15),
                            heightRatio * 0.72,
                          ],
                        }
                      : { scaleY: heightRatio }
                  }
                  transition={
                    isPlaying
                      ? {
                          repeat: Infinity,
                          duration: 0.6 + (idx % 5) * 0.14,
                          ease: "easeInOut",
                        }
                      : { duration: 0.25 }
                  }
                  style={{ height: "100%", originY: 0.5 }}
                  className={`flex-1 rounded-full transition-colors ${
                    isFilled
                      ? "bg-gradient-to-t from-[#f5d08a] to-[#e8a0bf]"
                      : "bg-white/18"
                  }`}
                />
              );
            })}
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Seek voice note"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>

          <p className="mt-1.5 text-[11px] text-slate-400">
            {isPlaying
              ? "Playing just for you — background music paused"
              : "Tap play to listen"}
          </p>
        </div>
      </div>
    </motion.section>
  );
}
