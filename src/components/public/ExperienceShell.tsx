"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Eye, Loader2, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioCoordinator } from "@/context/AudioContext";
import type { PublicConfigResponse } from "@/lib/types";
import { uploadReactionVideoBlob } from "@/lib/upload-client";
import AmbientStarfield from "./AmbientStarfield";
import CountdownLock from "./CountdownLock";
import EnvelopeLetter from "./EnvelopeLetter";
import MediaGallery from "./MediaGallery";
import MidnightReveal from "./MidnightReveal";
import MusicPill from "./MusicPill";
import ReplayFireworks from "./ReplayFireworks";
import ScratchCard from "./ScratchCard";
import ShootingStarWish from "./ShootingStarWish";
import SplashGate from "./SplashGate";
import TimeTogetherCounter from "./TimeTogetherCounter";
import VoiceNotePlayer from "./VoiceNotePlayer";

interface ExperienceShellProps {
  initialConfig: PublicConfigResponse;
}

type ExperienceStage = "splash" | "countdown" | "reveal" | "unlocked";
type ReactionStatus = "idle" | "recording" | "uploading" | "saved" | "error";

const CANDIDATE_MIME_TYPES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

function selectSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  return CANDIDATE_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
}

export default function ExperienceShell({ initialConfig }: ExperienceShellProps) {
  const { setBgMusicUrl, unlockExperienceAudio } = useAudioCoordinator();
  const [config, setConfig] = useState<PublicConfigResponse>(initialConfig);
  const [stage, setStage] = useState<ExperienceStage>("splash");

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [reactionStatus, setReactionStatus] = useState<ReactionStatus>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [reactionError, setReactionError] = useState<string | null>(null);

  const retryTimerRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const mimeTypeRef = useRef<string>("video/webm");
  const elapsedRef = useRef<number>(0);
  const manualStopRef = useRef<boolean>(false);
  const stageRef = useRef<ExperienceStage>("splash");
  const lastFailedBlobRef = useRef<{
    chunks: BlobPart[];
    mimeType: string;
    durationSec: number;
  } | null>(null);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    setBgMusicUrl(config.bgMusicUrl);
  }, [config.bgMusicUrl, setBgMusicUrl]);

  const stopStreamTracks = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.onended = null;
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
      manualStopRef.current = true;
      if (recorderRef.current && recorderRef.current.state === "recording") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore unmount stop error
        }
      }
      stopStreamTracks();
    };
  }, [stopStreamTracks]);

  const refreshPublicConfig = useCallback(async (): Promise<PublicConfigResponse | null> => {
    try {
      const res = await fetch("/api/public/config", { cache: "no-store" });
      if (!res.ok) return null;
      const latest = (await res.json()) as PublicConfigResponse;
      setConfig(latest);
      return latest;
    } catch {
      return null;
    }
  }, []);

  const uploadRecordedChunks = useCallback(
    async (chunks: BlobPart[], mimeType: string, durationSec: number) => {
      if (chunks.length === 0) {
        setReactionStatus("error");
        setReactionError("No video data captured.");
        return;
      }

      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      if (blob.size < 1024) {
        setReactionStatus("error");
        setReactionError("Recording was too short.");
        return;
      }

      setReactionStatus("uploading");
      setUploadProgress(2);
      setReactionError(null);

      try {
        const currentStage = stageRef.current;
        const stageContext =
          currentStage === "countdown" || currentStage === "reveal" || currentStage === "unlocked"
            ? currentStage
            : "experience";

        await uploadReactionVideoBlob({
          blob,
          mimeType: mimeType || blob.type || "video/webm",
          durationSeconds: durationSec,
          stageContext,
          onProgress: setUploadProgress,
        });

        lastFailedBlobRef.current = null;
        setReactionStatus("saved");
      } catch (err) {
        lastFailedBlobRef.current = { chunks, mimeType, durationSec };
        setReactionStatus("error");
        setReactionError(err instanceof Error ? err.message : "Could not save.");
      }
    },
    []
  );

  const startSelfieCameraRecording = useCallback(async (): Promise<boolean> => {
    setCameraError(null);
    setReactionError(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function" ||
      typeof MediaRecorder === "undefined"
    ) {
      setCameraError(
        "Your browser does not support camera access. Please open this link in Safari or Chrome over HTTPS."
      );
      return false;
    }

    stopStreamTracks();
    chunksRef.current = [];
    manualStopRef.current = false;
    elapsedRef.current = 0;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "user" },
          width: { ideal: 720 },
          height: { ideal: 1280 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setCameraError(
          "Camera & microphone access is required in your browser settings before entering. Please allow access and tap Enter again."
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setCameraError(
          "No front camera or microphone was detected on this device."
        );
      } else {
        setCameraError(
          "Could not start the camera. Make sure no other app is using it and try again."
        );
      }
      return false;
    }

    const videoTrack = stream.getVideoTracks()[0];
    if (!videoTrack || videoTrack.readyState !== "live") {
      for (const t of stream.getTracks()) t.stop();
      setCameraError("Camera did not become active. Please try again.");
      return false;
    }

    const preferredMime = selectSupportedMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = preferredMime
        ? new MediaRecorder(stream, {
            mimeType: preferredMime,
            videoBitsPerSecond: 750_000,
            audioBitsPerSecond: 64_000,
          })
        : new MediaRecorder(stream, {
            videoBitsPerSecond: 750_000,
            audioBitsPerSecond: 64_000,
          });
    } catch {
      try {
        recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
      } catch {
        for (const t of stream.getTracks()) t.stop();
        setCameraError("This browser could not initialize video recording.");
        return false;
      }
    }

    mimeTypeRef.current = recorder.mimeType || preferredMime || "video/webm";
    streamRef.current = stream;
    recorderRef.current = recorder;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onerror = () => {
      if (!manualStopRef.current) {
        stopStreamTracks();
        setReactionStatus("idle");
        setCameraError("Camera access was interrupted. Please allow camera access and tap Enter again.");
        setStage("splash");
      }
    };

    videoTrack.onended = () => {
      if (manualStopRef.current) return;
      const capturedChunks = [...chunksRef.current];
      const capturedMime = mimeTypeRef.current;
      const capturedSeconds = elapsedRef.current;

      if (recorder.state === "recording") {
        try {
          recorder.stop();
        } catch {
          // Ignore
        }
      }
      stopStreamTracks();
      setReactionStatus("idle");
      setCameraError(
        "Camera was stopped or disconnected. Please allow camera access and tap Enter to continue."
      );
      setStage("splash");

      if (capturedChunks.length > 0 && capturedSeconds >= 2) {
        void uploadRecordedChunks(capturedChunks, capturedMime, capturedSeconds);
      }
    };

    const started = await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };

      recorder.onstart = () => finish(true);
      try {
        recorder.start(1000);
        if (recorder.state === "recording") {
          finish(true);
        }
        window.setTimeout(() => {
          finish(recorder.state === "recording");
        }, 1200);
      } catch {
        finish(false);
      }
    });

    if (!started || videoTrack.readyState !== "live") {
      manualStopRef.current = true;
      stopStreamTracks();
      setCameraError("Camera failed to start. Please allow camera access and retry.");
      return false;
    }

    setReactionStatus("recording");
    timerIntervalRef.current = window.setInterval(() => {
      elapsedRef.current += 1;
    }, 1000);

    return true;
  }, [stopStreamTracks, uploadRecordedChunks]);

  const handleFinishAndSaveReaction = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") {
      setReactionStatus("saved");
      return;
    }

    manualStopRef.current = true;
    const durationSec = elapsedRef.current;

    await new Promise<void>((resolve) => {
      const prevOnStop = recorder.onstop;
      recorder.onstop = (ev) => {
        if (typeof prevOnStop === "function") {
          prevOnStop.call(recorder, ev);
        }
        resolve();
      };
      try {
        recorder.stop();
      } catch {
        resolve();
      }
    });

    const finalMime = recorder.mimeType || mimeTypeRef.current || "video/webm";
    const finalChunks = [...chunksRef.current];
    chunksRef.current = [];
    stopStreamTracks();

    await uploadRecordedChunks(finalChunks, finalMime, durationSec);
  }, [stopStreamTracks, uploadRecordedChunks]);

  const handleEnterSplash = async () => {
    const latest = await refreshPublicConfig();
    const effective = latest ?? config;

    if (effective.reactionRequired) {
      const ok = await startSelfieCameraRecording();
      if (!ok) {
        return;
      }
    }

    await unlockExperienceAudio(effective.bgMusicUrl);

    if (effective.isUnlocked && effective.unlockedContent) {
      setStage("reveal");
    } else {
      setStage("countdown");
    }
  };

  const handleCountdownComplete = useCallback(async () => {
    let latest = await refreshPublicConfig();
    if (latest?.isUnlocked && latest.unlockedContent) {
      setStage("reveal");
      return;
    }

    if (latest) {
      const remaining = Math.max(
        250,
        Date.parse(latest.unlockAt) - Date.parse(latest.serverNow) + 150
      );
      if (remaining < 10000) {
        await new Promise<void>((resolve) => {
          retryTimerRef.current = window.setTimeout(resolve, remaining);
        });
        latest = await refreshPublicConfig();
        if (latest?.isUnlocked && latest.unlockedContent) {
          setStage("reveal");
        }
      }
    }
  }, [refreshPublicConfig]);

  const unlocked = config.unlockedContent;

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <AmbientStarfield />

      {stage !== "splash" && <MusicPill />}

      {stage !== "splash" && config.previewUnlocked && (
        <div className="fixed top-4 left-4 z-40 safe-top">
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full border-[#e8a0bf]/45 px-3 py-1.5 text-[11px] font-semibold text-[#e8a0bf]">
            <Eye className="h-3.5 w-3.5" />
            <span>Preview Mode</span>
          </span>
        </div>
      )}

      <AnimatePresence mode="wait">
        {stage === "splash" && (
          <SplashGate
            key="splash"
            hasBgMusic={Boolean(config.bgMusicUrl)}
            reactionRequired={config.reactionRequired}
            splashImageUrl={config.splashImageUrl}
            cameraError={cameraError}
            onEnter={handleEnterSplash}
          />
        )}

        {stage === "countdown" && (
          <CountdownLock
            key="countdown"
            unlockAt={config.unlockAt}
            serverNow={config.serverNow}
            title={config.countdownTitle}
            subtitle={config.countdownSubtitle}
            onCountdownComplete={() => void handleCountdownComplete()}
          />
        )}

        {stage === "reveal" && unlocked && (
          <MidnightReveal
            key="reveal"
            revealTitle={unlocked.revealTitle}
            revealSubtitle={unlocked.revealSubtitle}
            onOpenSurprise={() => setStage("unlocked")}
          />
        )}

        {stage === "unlocked" && unlocked && (
          <motion.main
            key="unlocked-flow"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="relative z-10 mx-auto max-w-lg px-4 pt-20 pb-16 safe-top safe-bottom sm:px-6"
          >
            {/* Header Greeting */}
            <header className="mb-8 text-center">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#f5d08a]/30 bg-[#f5d08a]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#fae5ba]">
                <Sparkles className="h-3.5 w-3.5 text-[#f5d08a]" />
                <span>2027</span>
              </div>
              <h1
                dir="auto"
                className="gold-gradient-text font-serif text-3xl leading-tight font-bold sm:text-4xl"
              >
                {unlocked.revealTitle}
              </h1>
              <p
                dir="auto"
                className="mx-auto mt-2.5 max-w-xs text-sm leading-relaxed text-slate-300/85"
              >
                {unlocked.revealSubtitle}
              </p>
            </header>

            <div className="space-y-8">
              {/* 1. Live Time Together Counter */}
              <TimeTogetherCounter
                startDate={unlocked.relationshipStartDate}
                subtitle={unlocked.counterSubtitle}
              />

              {/* 2. Interactive 3D Envelope Letter */}
              <EnvelopeLetter
                title={unlocked.letterTitle}
                body={unlocked.letterBody}
              />

              {/* 3. Personal Voice Note Player */}
              <VoiceNotePlayer
                key={unlocked.voiceNoteUrl ?? "no-voice"}
                voiceNoteUrl={unlocked.voiceNoteUrl}
                previewUnlocked={config.previewUnlocked}
              />

              {/* 4. Gold Foil Scratch-to-Reveal Card */}
              {unlocked.scratchEnabled && (
                <ScratchCard
                  promptText={unlocked.scratchPromptText}
                  revealText={unlocked.scratchRevealText}
                  revealImageUrl={unlocked.scratchRevealImageUrl}
                />
              )}

              {/* 5. Photos & Videos Gallery */}
              <MediaGallery
                items={unlocked.gallery}
                previewUnlocked={config.previewUnlocked}
              />

              {/* 6. 2027 Shooting Star Wish Finale */}
              <ShootingStarWish />

              {/* 7. Finished Button */}
              <div className="flex flex-col items-center gap-2 pt-2">
                {reactionStatus === "recording" && (
                  <button
                    type="button"
                    onClick={() => void handleFinishAndSaveReaction()}
                    className="gold-shimmer-btn inline-flex items-center justify-center gap-2 rounded-full px-9 py-3.5 text-sm font-semibold text-[#fff6e3] transition active:scale-[0.97]"
                  >
                    <span>Finished ✨</span>
                  </button>
                )}

                {reactionStatus === "uploading" && (
                  <div className="glass-pill inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-medium text-[#fae5ba]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#f5d08a]" />
                    <span className="tabular-nums">Saving ({uploadProgress}%)...</span>
                  </div>
                )}

                {reactionStatus === "saved" && (
                  <div className="glass-pill inline-flex items-center gap-2 rounded-full border-[#f5d08a]/50 px-7 py-3 text-sm font-semibold text-[#fae5ba]">
                    <Check className="h-4 w-4 text-[#f5d08a]" />
                    <span>Finished ✓</span>
                  </div>
                )}

                {reactionStatus === "error" && (
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-xs text-rose-300">
                      {reactionError ?? "Could not save."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const failed = lastFailedBlobRef.current;
                        if (failed) {
                          void uploadRecordedChunks(
                            failed.chunks,
                            failed.mimeType,
                            failed.durationSec
                          );
                        } else {
                          setReactionStatus("saved");
                        }
                      }}
                      className="gold-shimmer-btn rounded-full px-7 py-2.5 text-xs font-semibold text-[#fff6e3]"
                    >
                      Retry Save ✨
                    </button>
                  </div>
                )}

                {reactionStatus === "idle" && (
                  <button
                    type="button"
                    onClick={() => setReactionStatus("saved")}
                    className="gold-shimmer-btn inline-flex items-center justify-center gap-2 rounded-full px-9 py-3.5 text-sm font-semibold text-[#fff6e3] transition active:scale-[0.97]"
                  >
                    <span>Finished ✨</span>
                  </button>
                )}
              </div>

              {/* 8. Replay Fireworks */}
              <ReplayFireworks />
            </div>

            <footer className="mt-12 text-center text-[11px] tracking-[0.2em] uppercase text-slate-500">
              Midnight 2027 ✨
            </footer>
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}
