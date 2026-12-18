"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Eye, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioCoordinator } from "@/context/AudioContext";
import type { PublicConfigResponse } from "@/lib/types";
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

export default function ExperienceShell({ initialConfig }: ExperienceShellProps) {
  const { setBgMusicUrl, unlockExperienceAudio } = useAudioCoordinator();
  const [config, setConfig] = useState<PublicConfigResponse>(initialConfig);
  const [stage, setStage] = useState<ExperienceStage>("splash");
  const retryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setBgMusicUrl(config.bgMusicUrl);
  }, [config.bgMusicUrl, setBgMusicUrl]);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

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

  const handleEnterSplash = async () => {
    await unlockExperienceAudio(config.bgMusicUrl);
    const latest = await refreshPublicConfig();
    const effective = latest ?? config;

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

    // Handle sub-second server/client clock skew cleanly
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

              {/* 7. Replay Fireworks */}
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
