"use client";

import { motion } from "framer-motion";
import { Check, Loader2, Maximize2, Minimize2, Send, Video } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface ReactionCamPillProps {
  stream: MediaStream | null;
  status: "idle" | "recording" | "uploading" | "saved" | "error";
  elapsedSeconds: number;
  uploadProgress: number;
  errorMessage: string | null;
  onFinishAndSave: () => Promise<void>;
  onRestartRecording: () => Promise<void>;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function ReactionCamPill({
  stream,
  status,
  elapsedSeconds,
  uploadProgress,
  errorMessage,
  onFinishAndSave,
  onRestartRecording,
}: ReactionCamPillProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream && status === "recording") {
      el.srcObject = stream;
      void el.play().catch(() => undefined);
    } else {
      el.srcObject = null;
    }
  }, [stream, status, expanded]);

  if (status === "idle") return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="fixed top-4 left-4 z-40 safe-top"
    >
      {status === "recording" && (
        <div className="glass-pill flex flex-col gap-2 rounded-2xl p-2 shadow-xl">
          <div className="flex items-center gap-2">
            {/* Live mirrored front selfie preview */}
            <div
              className={`relative overflow-hidden rounded-xl border border-[#f5d08a]/40 bg-black transition-all ${
                expanded ? "h-32 w-24" : "h-9 w-9"
              }`}
            >
              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                className="h-full w-full -scale-x-100 object-cover"
              />
              <span className="absolute top-1 left-1 h-2 w-2 animate-pulse rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
            </div>

            <div className="pr-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#fae5ba]">
                <span className="text-rose-400">REC</span>
                <span className="tabular-nums">{formatDuration(elapsedSeconds)}</span>
              </div>

              <div className="mt-1 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void onFinishAndSave()}
                  className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#f5d08a] to-[#e8a0bf] px-2.5 py-1 text-[10px] font-bold text-[#070914] transition active:scale-95"
                >
                  <Send className="h-2.5 w-2.5" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  aria-label={expanded ? "Minimize camera preview" : "Expand camera preview"}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300"
                >
                  {expanded ? (
                    <Minimize2 className="h-3 w-3" />
                  ) : (
                    <Maximize2 className="h-3 w-3" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {status === "uploading" && (
        <div className="glass-pill flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-[#fae5ba]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#f5d08a]" />
          <span className="tabular-nums">Saving reaction {uploadProgress}%</span>
        </div>
      )}

      {status === "saved" && (
        <div className="glass-pill flex items-center gap-2 rounded-full border-[#f5d08a]/45 px-3.5 py-2 text-xs font-medium text-[#fae5ba]">
          <Check className="h-3.5 w-3.5 text-[#f5d08a]" />
          <span>Reaction Saved</span>
          <button
            type="button"
            onClick={() => void onRestartRecording()}
            className="ml-1 rounded-full border border-[#f5d08a]/35 bg-[#f5d08a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#fff6e3]"
          >
            New Clip
          </button>
        </div>
      )}

      {status === "error" && (
        <div className="glass-pill flex items-center gap-2 rounded-full border-rose-400/50 px-3.5 py-2 text-xs font-medium text-rose-200">
          <Video className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-[160px] truncate">{errorMessage ?? "Save error"}</span>
          <button
            type="button"
            onClick={() => void onRestartRecording()}
            className="rounded-full border border-rose-300/40 bg-rose-500/20 px-2 py-0.5 text-[10px]"
          >
            Retry
          </button>
        </div>
      )}
    </motion.div>
  );
}
