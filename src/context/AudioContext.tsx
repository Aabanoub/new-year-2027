"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

type ForegroundKind = "none" | "voice" | "video";

interface AudioContextValue {
  hasEntered: boolean;
  bgMusicUrl: string | null;
  isBgPlaying: boolean;
  isUserMuted: boolean;
  foregroundKind: ForegroundKind;
  setBgMusicUrl: (url: string | null) => void;
  primeAudioSilently: () => Promise<void>;
  unlockExperienceAudio: (initialUrl?: string | null) => Promise<void>;
  ensureBgMusicPlaying: () => Promise<void>;
  toggleBgMusic: () => Promise<void>;
  beginVoiceNote: (pauseSelf?: () => void) => void;
  endVoiceNote: () => void;
  beginVideoPlayback: (pauseSelf?: () => void) => void;
  endVideoPlayback: () => void;
}

const AudioCoordinatorContext = createContext<AudioContextValue | null>(null);

const TARGET_BG_VOLUME = 0.45;
const FADE_DURATION_MS = 650;
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const [hasEntered, setHasEntered] = useState(false);
  const [bgMusicUrl, setBgMusicUrlState] = useState<string | null>(null);
  const [isBgPlaying, setIsBgPlaying] = useState(false);
  const [isUserMuted, setIsUserMuted] = useState(false);
  const [foregroundKind, setForegroundKind] = useState<ForegroundKind>("none");

  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const bgUrlRef = useRef<string | null>(null);
  const hasEnteredRef = useRef(false);
  const isUserMutedRef = useRef(false);
  const foregroundKindRef = useRef<ForegroundKind>("none");
  const fadeFrameRef = useRef<number | null>(null);
  const fadeTokenRef = useRef(0);

  const pauseVoiceRef = useRef<(() => void) | null>(null);
  const pauseVideoRef = useRef<(() => void) | null>(null);

  const cancelActiveFade = useCallback(() => {
    fadeTokenRef.current += 1;
    if (fadeFrameRef.current !== null) {
      cancelAnimationFrame(fadeFrameRef.current);
      fadeFrameRef.current = null;
    }
  }, []);

  const ensureAudioElement = useCallback((url: string | null): HTMLAudioElement | null => {
    if (typeof window === "undefined" || !url) return null;

    if (!bgAudioRef.current) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = TARGET_BG_VOLUME;
      bgAudioRef.current = audio;
    }

    const audio = bgAudioRef.current;
    if (audio.dataset.sourceUrl !== url) {
      audio.src = url;
      audio.dataset.sourceUrl = url;
      audio.load();
    }

    return audio;
  }, []);

  const setVolumeSafe = (audio: HTMLAudioElement, volume: number) => {
    try {
      audio.volume = Math.max(0, Math.min(1, volume));
    } catch {
      // Some mobile browsers treat HTMLAudioElement.volume as read-only
    }
  };

  const fadeInAndPlayBg = useCallback(
    async (explicitUrl?: string | null) => {
      const targetUrl = explicitUrl !== undefined ? explicitUrl : bgUrlRef.current;
      const audio = ensureAudioElement(targetUrl);
      if (!audio) {
        setIsBgPlaying(false);
        return;
      }

      cancelActiveFade();
      const token = ++fadeTokenRef.current;

      setVolumeSafe(audio, 0.02);
      try {
        await audio.play();
        if (token !== fadeTokenRef.current) return;
        setIsBgPlaying(true);
      } catch {
        setIsBgPlaying(false);
        return;
      }

      const startTime = performance.now();
      const step = (now: number) => {
        if (token !== fadeTokenRef.current) return;
        const progress = Math.min(1, (now - startTime) / FADE_DURATION_MS);
        const eased = 1 - Math.pow(1 - progress, 2);
        setVolumeSafe(audio, 0.02 + (TARGET_BG_VOLUME - 0.02) * eased);

        if (progress < 1) {
          fadeFrameRef.current = requestAnimationFrame(step);
        } else {
          fadeFrameRef.current = null;
        }
      };

      fadeFrameRef.current = requestAnimationFrame(step);
    },
    [cancelActiveFade, ensureAudioElement]
  );

  const fadeOutAndPauseBg = useCallback(() => {
    const audio = bgAudioRef.current;
    if (!audio || audio.paused) {
      setIsBgPlaying(false);
      return;
    }

    cancelActiveFade();
    const token = ++fadeTokenRef.current;
    const initialVol = audio.volume || TARGET_BG_VOLUME;
    const startTime = performance.now();

    const step = (now: number) => {
      if (token !== fadeTokenRef.current) return;
      const progress = Math.min(1, (now - startTime) / (FADE_DURATION_MS * 0.75));
      setVolumeSafe(audio, initialVol * (1 - progress));

      if (progress < 1) {
        fadeFrameRef.current = requestAnimationFrame(step);
      } else {
        audio.pause();
        setVolumeSafe(audio, TARGET_BG_VOLUME);
        setIsBgPlaying(false);
        fadeFrameRef.current = null;
      }
    };

    fadeFrameRef.current = requestAnimationFrame(step);
  }, [cancelActiveFade]);

  const setBgMusicUrl = useCallback(
    (url: string | null) => {
      const prevUrl = bgUrlRef.current;
      if (prevUrl === url) return;
      bgUrlRef.current = url;
      setBgMusicUrlState(url);

      if (!url) {
        cancelActiveFade();
        if (bgAudioRef.current) {
          bgAudioRef.current.pause();
          bgAudioRef.current.removeAttribute("src");
          delete bgAudioRef.current.dataset.sourceUrl;
        }
        setIsBgPlaying(false);
        return;
      }

      if (
        hasEnteredRef.current &&
        !isUserMutedRef.current &&
        foregroundKindRef.current === "none" &&
        prevUrl !== url
      ) {
        void fadeInAndPlayBg(url);
      }
    },
    [cancelActiveFade, fadeInAndPlayBg]
  );

  const primeAudioSilently = useCallback(async () => {
    hasEnteredRef.current = true;
    setHasEntered(true);

    if (typeof window === "undefined") return;
    if (!bgAudioRef.current) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = TARGET_BG_VOLUME;
      bgAudioRef.current = audio;
    }

    const audio = bgAudioRef.current;
    if (audio.dataset.sourceUrl) return;

    try {
      audio.muted = true;
      audio.src = SILENT_WAV_DATA_URI;
      await audio.play();
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // Ignore silent unlock rejections
    } finally {
      audio.muted = false;
      audio.removeAttribute("src");
      delete audio.dataset.sourceUrl;
    }
  }, []);

  const unlockExperienceAudio = useCallback(
    async (initialUrl?: string | null) => {
      hasEnteredRef.current = true;
      setHasEntered(true);

      if (initialUrl !== undefined) {
        bgUrlRef.current = initialUrl;
        setBgMusicUrlState(initialUrl);
      }

      const urlToPlay = initialUrl !== undefined ? initialUrl : bgUrlRef.current;
      if (urlToPlay && !isUserMutedRef.current && foregroundKindRef.current === "none") {
        await fadeInAndPlayBg(urlToPlay);
      }
    },
    [fadeInAndPlayBg]
  );

  const ensureBgMusicPlaying = useCallback(async () => {
    const audio = bgAudioRef.current;
    if (
      bgUrlRef.current &&
      !isUserMutedRef.current &&
      foregroundKindRef.current === "none" &&
      (!audio || audio.paused)
    ) {
      await fadeInAndPlayBg(bgUrlRef.current);
    }
  }, [fadeInAndPlayBg]);

  const toggleBgMusic = useCallback(async () => {
    if (!bgUrlRef.current) return;

    if (isBgPlaying || (!isUserMutedRef.current && foregroundKindRef.current === "none")) {
      isUserMutedRef.current = true;
      setIsUserMuted(true);
      fadeOutAndPauseBg();
      return;
    }

    // User manually chose to unmute/play BG music -> pause any foreground voice/video first
    if (foregroundKindRef.current === "voice") {
      pauseVoiceRef.current?.();
      foregroundKindRef.current = "none";
      setForegroundKind("none");
    } else if (foregroundKindRef.current === "video") {
      pauseVideoRef.current?.();
      foregroundKindRef.current = "none";
      setForegroundKind("none");
    }

    isUserMutedRef.current = false;
    setIsUserMuted(false);
    hasEnteredRef.current = true;
    setHasEntered(true);
    await fadeInAndPlayBg();
  }, [fadeInAndPlayBg, fadeOutAndPauseBg, isBgPlaying]);

  const beginVoiceNote = useCallback(
    (pauseSelf?: () => void) => {
      if (foregroundKindRef.current === "video") {
        pauseVideoRef.current?.();
      }
      pauseVoiceRef.current = pauseSelf ?? null;
      foregroundKindRef.current = "voice";
      setForegroundKind("voice");
      fadeOutAndPauseBg();
    },
    [fadeOutAndPauseBg]
  );

  const endVoiceNote = useCallback(() => {
    if (foregroundKindRef.current === "voice") {
      foregroundKindRef.current = "none";
      setForegroundKind("none");
      pauseVoiceRef.current = null;
      if (hasEnteredRef.current && !isUserMutedRef.current && bgUrlRef.current) {
        void fadeInAndPlayBg();
      }
    }
  }, [fadeInAndPlayBg]);

  const beginVideoPlayback = useCallback(
    (pauseSelf?: () => void) => {
      if (foregroundKindRef.current === "voice") {
        pauseVoiceRef.current?.();
      }
      pauseVideoRef.current = pauseSelf ?? null;
      foregroundKindRef.current = "video";
      setForegroundKind("video");
      fadeOutAndPauseBg();
    },
    [fadeOutAndPauseBg]
  );

  const endVideoPlayback = useCallback(() => {
    if (foregroundKindRef.current === "video") {
      foregroundKindRef.current = "none";
      setForegroundKind("none");
      pauseVideoRef.current = null;
      if (hasEnteredRef.current && !isUserMutedRef.current && bgUrlRef.current) {
        void fadeInAndPlayBg();
      }
    }
  }, [fadeInAndPlayBg]);

  useEffect(() => {
    return () => {
      cancelActiveFade();
      if (bgAudioRef.current) {
        bgAudioRef.current.pause();
        bgAudioRef.current = null;
      }
    };
  }, [cancelActiveFade]);

  return (
    <AudioCoordinatorContext.Provider
      value={{
        hasEntered,
        bgMusicUrl,
        isBgPlaying,
        isUserMuted,
        foregroundKind,
        setBgMusicUrl,
        primeAudioSilently,
        unlockExperienceAudio,
        ensureBgMusicPlaying,
        toggleBgMusic,
        beginVoiceNote,
        endVoiceNote,
        beginVideoPlayback,
        endVideoPlayback,
      }}
    >
      {children}
    </AudioCoordinatorContext.Provider>
  );
}

export function useAudioCoordinator() {
  const ctx = useContext(AudioCoordinatorContext);
  if (!ctx) {
    throw new Error("useAudioCoordinator must be used within an AudioProvider.");
  }
  return ctx;
}
