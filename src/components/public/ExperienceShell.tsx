"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Eye, Loader2, Send, Sparkles, Video } from "lucide-react";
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
import ReactionCamPill from "./ReactionCamPill";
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
  const [reactionStream, setReactionStream] = useState<MediaStream | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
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
    setReactionStream(null);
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

        setReactionStatus("saved");
      } catch (err) {
        setReactionStatus("error");
        setReactionError(err instanceof Error ? err.message : "Could not upload reaction.");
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
        "Your browser does not support camera video recording. Please open this link in Safari or Chrome over HTTPS."
      );
      return false;
    }

    stopStreamTracks();
    chunksRef.current = [];
    manualStopRef.current = false;
    elapsedRef.current = 0;
    setElapsedSeconds(0);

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
          "Camera & microphone permission was denied. Please allow front selfie camera access in your browser settings and tap again to unlock."
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setCameraError(
          "No front selfie camera or microphone was detected on this device."
        );
      } else {
        setCameraError(
          "Could not start your front camera. Make sure no other app is using the camera and try again."
        );
      }
      return false;
    }

    const videoTrack = stream.getVideoTracks()[0];
    if (!videoTrack || videoTrack.readyState !== "live") {
      for (const t of stream.getTracks()) t.stop();
      setCameraError("Front camera stream did not become active. Please try again.");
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
    setReactionStream(stream);

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onerror = () => {
      if (!manualStopRef.current) {
        stopStreamTracks();
        setReactionStatus("idle");
        setCameraError("Camera recording interrupted. Re-enable your front camera to continue.");
        setStage("splash");
      }
    };

    // If camera is killed/revoked externally mid-experience, re-lock back to gate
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
        "Your front camera stopped or was turned off. Enable camera recording again to continue."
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
      setCameraError("Camera failed to start recording. Please allow camera access and retry.");
      return false;
    }

    setReactionStatus("recording");
    timerIntervalRef.current = window.setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
    }, 1000);

    return true;
  }, [stopStreamTracks, uploadRecordedChunks]);

  const handleFinishAndSaveReaction = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return;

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

      {stage !== "splash" && (
        <ReactionCamPill
          stream={reactionStream}
          status={reactionStatus}
          elapsedSeconds={elapsedSeconds}
          uploadProgress={uploadProgress}
          errorMessage={reactionError}
          onFinishAndSave={handleFinishAndSaveReaction}
          onRestartRecording={async () => {
            await startSelfieCameraRecording();
          }}
        />
      )}

      {stage !== "splash" && <MusicPill />}

      {stage !== "splash" && config.previewUnlocked && (
        <div className="fixed top-4 left-1/2 z-30 -translate-x-1/2 safe-top">
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full border-[#e8a0bf]/45 px-3 py-1.5 text-[11px] font-semibold text-[#e8a0bf]">
            <Eye className="h-3.5 w-3.5" />
            <span>Preview</span>
          </span>
        </div>
      )}

      <AnimatePresence mode="wait">
        {stage === "splash" && (
          <SplashGate
            key="splash"
            hasBgMusic={Boolean(config.bgMusicUrl)}
            reactionRequired={config.reactionRequired}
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
            className="relative z-10 mx-auto max-w-lg px-4 pt-24 pb-16 safe-top safe-bottom sm:px-6"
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

              {/* 7. Finish & Send Reaction Video Card */}
              {reactionStatus !== "idle" && (
                <section className="glass-card rounded-[1.85rem] p-5 text-center sm:p-6">
                  <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#f5d08a]">
                    <Video className="h-4 w-4 text-[#e8a0bf]" />
                    <span>Your Reaction Video</span>
                  </div>

                  {reactionStatus === "recording" && (
                    <>
                      <p className="text-xs leading-relaxed text-slate-300/85">
                        Your selfie camera is recording your reaction. When you are done exploring, tap below to send the video straight to your partner!
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleFinishAndSaveReaction()}
                        className="gold-shimmer-btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-[#fff6e3] transition active:scale-[0.98]"
                      >
                        <Send className="h-4 w-4 text-[#f5d08a]" />
                        <span>Finish &amp; Send Reaction Video ✨</span>
                      </button>
                    </>
                  )}

                  {reactionStatus === "uploading" && (
                    <div className="mt-2 flex flex-col items-center gap-2 py-2 text-xs text-[#fae5ba]">
                      <Loader2 className="h-5 w-5 animate-spin text-[#f5d08a]" />
                      <span className="tabular-nums">
                        Sending your reaction video ({uploadProgress}%)...
                      </span>
                    </div>
                  )}

                  {reactionStatus === "saved" && (
                    <div className="mt-2 flex flex-col items-center gap-2 py-2 text-xs text-[#fae5ba]">
                      <CheckCircle2 className="h-6 w-6 text-[#f5d08a]" />
                      <span>Your reaction video has been sent and saved ✨</span>
                    </div>
                  )}

                  {reactionStatus === "error" && (
                    <div className="mt-2 space-y-2 text-xs text-rose-200">
                      <p>{reactionError ?? "Could not upload reaction video."}</p>
                      <button
                        type="button"
                        onClick={() => void startSelfieCameraRecording()}
                        className="rounded-full border border-[#f5d08a]/35 bg-[#f5d08a]/15 px-4 py-2 text-xs font-semibold text-[#fae5ba]"
                      >
                        Record New Clip
                      </button>
                    </div>
                  )}
                </section>
              )}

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
